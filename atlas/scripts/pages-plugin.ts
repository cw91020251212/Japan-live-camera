import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';
import type { Plugin } from 'vite';
import { PREFECTURES, REGIONS } from '../src/regions';
import { TEMPORARILY_HIDDEN_PLACE_CODES } from '../src/place-route';
import { buildSocialPage, socialRoot } from './social-preview';

export function normalizePagesBase(value: string): string {
  if (!/^\/(?:[A-Za-z0-9._~-]+\/)*$/.test(value) || value.split('/').some(p => p === '.' || p === '..')) {
    throw new Error('Pages base must be / or a slash-delimited path such as /repository/.');
  }
  return value;
}

export const pagesRoutes = () => ['prefecture-map', 'history', 'heritage', 'castles', 'mascots', 'phrasebook', 'mountains', ...REGIONS.map(r => `map/${r.id}`), 'map/all', ...PREFECTURES.filter(p => !TEMPORARILY_HIDDEN_PLACE_CODES.has(p.code)).map(p => `places/${p.code}`)];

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

type ChunkMeta = {
  fileName: string;
  imports: readonly string[];
  css: readonly string[];
};

type BundleIndex = {
  byFile: Map<string, ChunkMeta>;
  byModule: Map<string, string>;
};

function collectClosure(index: BundleIndex, entryModuleIds: readonly string[]): { js: string[]; css: string[] } {
  const seen = new Set<string>();
  const js: string[] = [];
  const css = new Set<string>();
  const visit = (fileName: string) => {
    if (seen.has(fileName)) return;
    seen.add(fileName);
    const meta = index.byFile.get(fileName);
    if (!meta) return;
    js.push(fileName);
    for (const stylesheet of meta.css) css.add(stylesheet);
    for (const dep of meta.imports) visit(dep);
  };
  for (const modId of entryModuleIds) {
    const fileName = index.byModule.get(modId);
    if (fileName) visit(fileName);
  }
  return { js, css: [...css] };
}

function routeModuleTargets(route: string, srcRoot: string): string[] {
  const src = (name: string) => `${srcRoot}/${name}`;
  if (route === '') return [src('home.ts')];
  if (route.startsWith('map/')) return [src('map-page.ts')];
  if (route === 'mountains') return [src('mountain-map.ts')];
  if (route === 'heritage') return [src('heritage-map.ts'), src('heritage-data.ts'), src('heritage-details.ts')];
  if (route === 'castles') return [src('castles.ts')];
  if (route === 'prefecture-map') return [src('prefecture-atlas.ts')];
  if (route === 'history') return [src('history-map.ts')];
  if (route === 'mascots') return [src('mascot-directory.ts')];
  if (route === 'phrasebook') return [src('phrasebook-page.ts')];
  if (route.startsWith('places/')) {
    const code = route.slice('places/'.length);
    return [
      src('prefecture-page.ts'),
      src('heritage-data.ts'),
      src('heritage-details.ts'),
      src('prefecture-bundle-loader.ts'),
      `\0virtual:prefecture-bundle/${code}`,
    ];
  }
  return [];
}

function injectRouteHints(html: string, route: string, base: string, srcRoot: string, index: BundleIndex | null): string {
  if (!index) return html;
  const { js, css } = collectClosure(index, routeModuleTargets(route, srcRoot));
  const tags: string[] = [];
  const existing = new Set<string>();
  for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) existing.add(m[1]);
  const pushLink = (tag: string, href: string) => {
    if (existing.has(href)) return;
    existing.add(href);
    tags.push(tag);
  };

  for (const sheet of css) {
    const href = `${base}${sheet}`;
    pushLink(`<link rel="stylesheet" href="${href}"/>`, href);
  }
  for (const chunk of js) {
    const href = `${base}${chunk}`;
    pushLink(`<link rel="modulepreload" crossorigin href="${href}"/>`, href);
  }

  if (route === '') {
    const mobileHero = `${base}photos/hero-shinjuku-sm.webp`;
    const desktopHero = `${base}photos/hero-shinjuku.webp`;
    pushLink(`<link rel="preload" as="image" type="image/webp" href="${mobileHero}" media="(max-width: 640px)" fetchpriority="high"/>`, mobileHero);
    pushLink(`<link rel="preload" as="image" type="image/webp" href="${desktopHero}" media="(min-width: 641px)" fetchpriority="high"/>`, desktopHero);
  }
  if (route === '' || route.startsWith('map/') || route.startsWith('places/')) {
    const catalogHref = `${base}catalog.json`;
    pushLink(`<link rel="preload" as="fetch" href="${catalogHref}" crossorigin="anonymous"/>`, catalogHref);
  }
  if (route === 'history') {
    for (const file of [
      'prefecture-boundaries/internal-borders.geojson',
      'prefecture-boundaries/coastline-2019.geojson',
      'history-data/provinces-1868-dissolved.geojson',
      'history-data/provinces-1868-internal-borders.geojson',
    ]) {
      const href = `${base}${file}`;
      pushLink(`<link rel="preload" as="fetch" href="${href}" crossorigin="anonymous"/>`, href);
    }
  }
  if (route === 'mountains') {
    pushLink('<link rel="preconnect" href="https://cyberjapandata.gsi.go.jp" crossorigin/>', 'https://cyberjapandata.gsi.go.jp');
  } else if (route === 'heritage') {
    pushLink('<link rel="preconnect" href="https://tile.openstreetmap.org" crossorigin/>', 'https://tile.openstreetmap.org');
  }

  if (!tags.length) return html;
  return html.replace('</head>', `${tags.join('\n')}\n</head>`);
}

export function pagesPlugin(): Plugin {
  let base = '/', root = '', outDir = '', enabled = false, roots: string[] = [];
  let bundleIndex: BundleIndex | null = null;
  return {
    name: 'portable-github-pages', enforce: 'pre', apply: 'build',
    configResolved(config) {
      enabled = process.env.PAGES_RELEASE === '1' || config.base !== '/';
      if (!enabled) return;
      base = normalizePagesBase(config.base);
      root = config.root; outDir = resolve(root, config.build.outDir);
      roots = readdirSync(resolve(root, 'public'));
      bundleIndex = null;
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
    generateBundle(_options, bundle) {
      if (!enabled) return;
      const byFile = new Map<string, ChunkMeta>();
      const byModule = new Map<string, string>();
      for (const item of Object.values(bundle)) {
        if (item.type !== 'chunk') continue;
        const importedCss = (item as { viteMetadata?: { importedCss?: Set<string> } }).viteMetadata?.importedCss;
        byFile.set(item.fileName, {
          fileName: item.fileName,
          imports: item.imports,
          css: importedCss ? [...importedCss] : [],
        });
        const facade = item.facadeModuleId?.replaceAll('\\', '/');
        if (facade) byModule.set(facade, item.fileName);
        for (const modId of Object.keys(item.modules)) {
          const normalized = modId.replaceAll('\\', '/');
          if (!byModule.has(normalized)) byModule.set(normalized, item.fileName);
        }
      }
      bundleIndex = { byFile, byModule };
    },
    closeBundle() {
      if (!enabled) return;
      const srcRoot = resolve(root, 'src').replaceAll('\\', '/');
      const html = readFileSync(resolve(outDir, 'index.html'), 'utf8');
      const publicRoot = socialRoot(base, process.env.PAGES_PUBLIC_ORIGIN);
      writeFileSync(resolve(outDir, 'index.html'), injectRouteHints(buildSocialPage(html, '', publicRoot), '', base, srcRoot, bundleIndex));
      const credits = resolve(outDir, 'photo-credits.html');
      writeFileSync(credits, buildSocialPage(readFileSync(credits, 'utf8'), 'photo-credits.html', publicRoot));
      for (const route of pagesRoutes()) {
        const directory = resolve(outDir, route);
        mkdirSync(directory, {recursive: true});
        writeFileSync(
          resolve(directory, 'index.html'),
          injectRouteHints(buildSocialPage(html, route, publicRoot), route, base, srcRoot, bundleIndex),
        );
      }
      // Unknown paths retain the address/query/hash and render the SPA missing page.
      writeFileSync(resolve(outDir, '404.html'), buildSocialPage(html, '404', null));
      writeFileSync(resolve(outDir, '.nojekyll'), '');
    },
  };
}
