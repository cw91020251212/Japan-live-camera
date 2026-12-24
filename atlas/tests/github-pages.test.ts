// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import { parse } from 'yaml';
import { runInNewContext } from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';
import { appPathname } from '../src/pages-path';
import { resolveAtlasRoute } from '../src/place-route';
import { normalizePagesBase, pagesRoutes, scopePagesSource } from '../scripts/pages-plugin';

const roots = readdirSync('public');
const scope = (source: string, base = '/Japan-live-camera/atlas/') => scopePagesSource(source, 'fixture.ts', base, roots);

describe('portable GitHub Pages release', () => {
  it('accepts root, project and nested bases, rejects origins and traversal', () => {
    for (const base of ['/', '/repo/', '/Japan-live-camera/atlas/']) expect(normalizePagesBase(base)).toBe(base);
    for (const base of ['repo', '/repo', '//host/', '/a/../', '/./', 'https://host/']) expect(() => normalizePagesBase(base)).toThrow();
  });
  it('resolves every existing route under root and nested bases without query/hash mutation', () => {
    expect(pagesRoutes()).toContain('onsen');
    for (const base of ['/', '/repo/', '/Japan-live-camera/atlas/']) {
      expect(appPathname(base, base)).toBe('/');
      for (const route of pagesRoutes()) {
        const url = new URL(`${base}${route}?find=%E6%9D%B1%E4%BA%AC&camera=test#regions`, 'https://example.test');
        expect(resolveAtlasRoute(appPathname(url.pathname, base), url.searchParams).kind).not.toBe('missing');
        expect(url.search).toBe('?find=%E6%9D%B1%E4%BA%AC&camera=test');
        expect(url.hash).toBe('#regions');
      }
    }
    expect(appPathname('/repository/map/all', '/repo/')).toBe('/repository/map/all');
  });
  it('scopes dynamic navigation, fetches, photo/image literals and HTML, preserving external URLs and separators', () => {
    const source = `const name='extra-FOO'; const result={
      photo: '/photos/' + name + '.webp', image: \`/images/\${name}.webp\`,
      nested: '/Japan-live-camera/atlas/photos/already.webp', home: '/',
      html: '<a href="/#regions"><img src="/photos/extra-FOO.webp"></a>',
      route: \`/map/\${name}?camera=abc#main\`, catalog: '/catalog.json', boundary: \`/prefecture-boundaries/\${name}.json\`,
      external: 'https://example.com/photos/a.webp', provider: '/watch', network: '//cdn.test/a',
      parts: 'a/b'.split('/'), joined: ['a','b'].join('/')}; result;`;
    const transformed = scope(source);
    const result = runInNewContext(ts.transpileModule(transformed, {compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText);
    expect(result.photo).toBe('/Japan-live-camera/atlas/photos/extra-FOO.webp');
    expect(result.image).toBe('/Japan-live-camera/atlas/images/extra-FOO.webp');
    expect(result.nested).toBe('/Japan-live-camera/atlas/photos/already.webp');
    expect(result.home).toBe('/Japan-live-camera/atlas/');
    expect(result.html).toContain('href="/Japan-live-camera/atlas/#regions"');
    expect(result.html).toContain('src="/Japan-live-camera/atlas/photos/extra-FOO.webp"');
    expect(result.route).toBe('/Japan-live-camera/atlas/map/extra-FOO?camera=abc#main');
    expect(result.catalog).toBe('/Japan-live-camera/atlas/catalog.json');
    expect(result.boundary).toBe('/Japan-live-camera/atlas/prefecture-boundaries/extra-FOO.json');
    expect(result.external).toBe('https://example.com/photos/a.webp');
    expect(result.provider).toBe('/watch'); expect(result.network).toBe('//cdn.test/a');
    expect([...result.parts]).toEqual(['a','b']); expect(result.joined).toBe('a/b');
    expect(scope(source, '/')).toBe(source);
    expect(scope("const href='/map/all';", '/map/')).toContain("'/map/map/all'");
    expect(scope("const photo='/photos/extra-FOO.webp';", '/photos/')).toContain("'/photos/photos/extra-FOO.webp'");
  });
  it('rewrites the start of a local template URL, never a slash after interpolation', () => {
    const source = [
      'const id="r74OyneNmg8", size="mqdefault", count=14;',
      '[`https://i.ytimg.com/vi/${id}/${size}.jpg`, `https://cdn.test/${id}/photos/${size}`,',
      '`/photos/${id}/${size}.webp`, `${1}/${count}`, `<span>${id}</span><img src="/photos/${size}.webp">`];',
    ].join('\n');
    for (const base of ['/', '/repo/', '/Japan-live-camera/atlas/']) {
      expect(Array.from(runInNewContext(scope(source, base)))).toEqual([
        'https://i.ytimg.com/vi/r74OyneNmg8/mqdefault.jpg', 'https://cdn.test/r74OyneNmg8/photos/mqdefault',
        `${base}photos/r74OyneNmg8/mqdefault.webp`, '1/14', `<span>r74OyneNmg8</span><img src="${base}photos/mqdefault.webp">`,
      ]);
    }
  });
  it('covers current app URL boundaries without editing components', () => {
    for (const file of ['main.ts','home.ts','history-map.ts','map-page.ts','memory-controls.ts','live-boundary.ts','seasonal-photos.ts','directory-context.ts']) {
      const result = scope(readFileSync(`src/${file}`, 'utf8'));
      expect(result).not.toMatch(/(?:href|src)=["']\/(?!Japan-live-camera)/);
      expect(() => ts.transpileModule(result, {compilerOptions:{target:ts.ScriptTarget.ES2022}, reportDiagnostics:true})).not.toThrow();
    }
    const main=scope(readFileSync('src/main.ts','utf8'));
    expect(main).toContain('fetch(`${import.meta.env.BASE_URL}catalog.json`)');
    const catalogExpression=main.match(/fetch\((`[^`]+catalog\.json`)\)/)![1];
    for(const base of ['/', '/repo/', '/Japan-live-camera/atlas/']){
      expect(runInNewContext(catalogExpression.replaceAll('import.meta.env.BASE_URL',JSON.stringify(base)))).toBe(`${base}catalog.json`);
    }
    expect(scope(readFileSync('src/memory-controls.ts','utf8'))).toContain("assign('/Japan-live-camera/atlas/')");
    expect(scopePagesSource("a[href='/map/all']{}", 'fixture.css', '/repo/', roots)).toBe("a[href='/repo/map/all']{}");
  });
  it.each(['/', '/repo/', '/Japan-live-camera/atlas/'])('places text hits on the right prefecture and fragment under %s', base => {
    const source = scope(readFileSync('src/travel-anchor.ts', 'utf8'), base)
      .replaceAll('import.meta.env.BASE_URL', JSON.stringify(base));
    const compiled = ts.transpileModule(source, {compilerOptions:{target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.CommonJS}}).outputText;
    const exports: Record<string, any> = {};
    runInNewContext(compiled, {exports, URLSearchParams});
    const id = exports.travelAnchor('guide', '有珠山纜車');
    expect(exports.travelPassageHref('01', id)).toBe(`${base}places/01/#travel-guide-kcp-mw0-i9d-p0c-s7e`);
    expect(exports.homeContentSearchHref('洞爺湖')).toBe(`${base}?q=${encodeURIComponent('洞爺湖')}#home-search-results`);
  });
  it('renders a validated raw extra photo in jsdom with the production nested base', () => {
    const base = '/Japan-live-camera/atlas/';
    history.replaceState(null, '', `${base}places/13/?camera=test#main`);
    document.body.innerHTML = '';
    const source = scope(readFileSync('src/extra-photos.ts','utf8'))
      .replace(/const datasets = .*;/, 'const datasets = {};')
      .replaceAll('import.meta.env.BASE_URL', JSON.stringify(base));
    const compiled = ts.transpileModule(source, {compilerOptions:{target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.CommonJS}}).outputText;
    const exports: Record<string, any> = {};
    runInNewContext(compiled, {exports, document, URL});
    const raw = {code:'13', url:'/photos/extra-FOO.webp', caption:'東京', alt:'東京街景', author:'攝影者',
      sourceUrl:'https://example.test/source', license:'CC0 1.0', licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/', width:1200, height:800};
    const photos = exports.normalizeExtraPhotos([raw, {...raw, url:'/photos/../secret.webp'}]);
    expect(photos).toHaveLength(1);
    expect(photos[0].url).toBe(raw.url);
    document.body.append(exports.createExtraPhoto(photos[0]));
    expect(document.querySelector('img')!.src).toBe(`${location.origin}${base}photos/extra-FOO.webp`);
    expect(location.search).toBe('?camera=test');
    expect(location.hash).toBe('#main');
    document.body.innerHTML = '';
  });
  it('installs as a standalone app under the atlas base with a site-specific identity and scope', () => {
    const root = 'https://cw91020251212.github.io/Japan-live-camera/atlas/';
    const manifestUrl = new URL('site.webmanifest', root);
    const manifest = JSON.parse(readFileSync('public/site.webmanifest','utf8'));
    expect(manifest.display).toBe('standalone');
    expect(manifest.short_name).toBe('日本在望');
    for (const key of ['start_url', 'scope']) expect(new URL(manifest[key], manifestUrl).href).toBe(root);
    const start = new URL(manifest.start_url, manifestUrl);
    // The manifest spec resolves an explicit id against the origin, NOT the manifest folder.
    expect(manifest.id ? new URL(manifest.id, start.origin).href : start.href).toBe(root);
    for (const size of [192, 512]) {
      const icon = manifest.icons.find((x: {sizes:string}) => x.sizes === `${size}x${size}`);
      expect(new URL(icon.src, manifestUrl).href).toBe(`${root}icons/fuji-${size}.png`);
      const png = readFileSync(`public/${icon.src}`);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size,size]);
    }
  });
  it('deploys the latest default-branch commit instead of an older workflow_run head', () => {
    const workflow = readFileSync('../.github/workflows/deploy-pages.yml', 'utf8');
    expect(workflow).toContain('ref: ${{ github.sha }}');
    expect(workflow).not.toContain('github.event.workflow_run.head_sha');
  });
  it('verifies the exact Pages artifact before uploading it', () => {
    const workflow = readFileSync('../.github/workflows/deploy-pages.yml', 'utf8');
    const verify = workflow.indexOf('run: npm --prefix atlas run verify:pages');
    const upload = workflow.indexOf('actions/upload-pages-artifact@v3');
    expect(verify).toBeGreaterThan(-1);
    expect(upload).toBeGreaterThan(verify);
    expect(workflow).toContain('--dir ../dist/atlas');
  });
  it('keeps root GitHub Actions workflows parseable and the performance workflow runnable', () => {
    const folder = '../.github/workflows';
    for (const file of readdirSync(folder).filter(name => /\.ya?ml$/.test(name))) {
      expect(() => parse(readFileSync(`${folder}/${file}`, 'utf8')), file).not.toThrow();
    }
    const performance = parse(readFileSync(`${folder}/atlas-performance.yml`, 'utf8'));
    expect(performance.on).toHaveProperty('workflow_dispatch');
    expect(performance.jobs).toHaveProperty('lighthouse');
  });
  it('keeps workflow manual-only and builds a Pages artifact with gated deployment', () => {
    const workflow = readFileSync('.github/workflows/github-pages.yml','utf8');
    expect(workflow).toContain('workflow_dispatch:');
    expect(workflow).not.toMatch(/^\s+(push|pull_request|schedule|workflow_run):/m);
    for (const text of ['actions/configure-pages@v5','actions/upload-pages-artifact@v4','actions/deploy-pages@v4','needs: build','pages: write','id-token: write']) expect(workflow).toContain(text);
  });
});
