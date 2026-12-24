import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { socialRoot, socialPath } from './social-preview';
import { normalizePagesBase, pagesRoutes } from './pages-plugin';
import { localJsModuleSpecifiers } from './local-js-module-specifiers';

const args = process.argv.slice(2);
let base = '/', dir = 'dist-pages';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--base' && args[i + 1]) base = args[++i];
  else if (args[i] === '--dir' && args[i + 1]) dir = args[++i];
  else throw new Error(`Unknown/missing option: ${args[i]}`);
}
normalizePagesBase(base);
const root = resolve(dir);
const types: Record<string,string> = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml', '.webp':'image/webp', '.ttf':'font/ttf'};
const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', 'http://localhost');
    if (!url.pathname.startsWith(base)) {response.writeHead(404); response.end(); return;}
    let file = resolve(root, decodeURIComponent(url.pathname.slice(base.length)));
    if (file !== root && !file.startsWith(root + sep)) {response.writeHead(403); response.end(); return;}
    if ((await stat(file)).isDirectory()) {
      if (!url.pathname.endsWith('/')) {response.writeHead(301, {Location: url.pathname + '/' + url.search}); response.end(); return;}
      file = resolve(file, 'index.html');
    }
    response.writeHead(200, {'Content-Type': types[extname(file)] || 'application/octet-stream'});
    response.end(await readFile(file));
  } catch {
    response.writeHead(404, {'Content-Type':'text/html'});
    response.end(await readFile(resolve(root, '404.html')));
  }
});
await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
const address = server.address();
assert(address && typeof address !== 'string');
const origin = `http://127.0.0.1:${address.port}`;
let routes = 0, resources = 0;
try {
  const publicRoot = socialRoot(base, process.env.PAGES_PUBLIC_ORIGIN);
  const applicationScript = (doc: string) => /<script[^>]*type="module"[^>]+src="([^"]+)"/.exec(doc)?.[1];
  const script = applicationScript(await readFile(resolve(root, 'index.html'),'utf8'));
  assert(script && script.startsWith(base));
  for (const route of ['', ...pagesRoutes()]) {
    const path = base + route;
    const url = new URL(`${path}?find=%E6%9D%B1%E4%BA%AC&camera=demo#regions`, origin);
    const response = await fetch(url);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.equal(applicationScript(html), script, path);
    if (publicRoot) {
      assert(html.includes(`property="og:url" content="${new URL(socialPath(route), publicRoot).href}"`), path);
      assert(html.includes(`property="og:image" content="${new URL('share/fuji-v1.jpg', publicRoot).href}"`), path);
    }
    assert.equal(new URL(response.url).search, url.search, 'static directory redirect preserves query');
    assert.equal(url.hash, '#regions', 'no URL-rewriting redirect script');
    routes++;
  }
  const heritageDeepLink = new URL(`${base}heritage/?site=1418&pref=22&place=2`, origin);
  const heritageResponse = await fetch(heritageDeepLink);
  assert.equal(heritageResponse.status, 200, 'heritage direct deep link');
  assert.equal(new URL(heritageResponse.url).search, heritageDeepLink.search, 'heritage site/county/component retained');
  assert.equal(applicationScript(await heritageResponse.text()), script, 'heritage uses original app');
  for (const path of ['photo-credits.html', 'catalog.json', 'mark.svg', 'icons/fuji-32.png', 'icons/fuji-180.png', 'icons/fuji-192.png', 'icons/fuji-512.png', 'site.webmanifest', 'share/fuji-v1.jpg', 'fonts/atlas-serif.ttf', 'prefecture-boundaries/13.json']) {
    assert.equal((await fetch(origin + base + path)).status, 200, path); resources++;
  }
  const files: string[] = [];
  const walk = async (prefix: string) => {
    for (const entry of await readdir(resolve(root, prefix), {withFileTypes:true})) {
      const path = prefix + entry.name;
      if (entry.isDirectory()) await walk(path + '/'); else files.push(path);
    }
  };
  await walk('');
  for (const file of files.filter(f => /\.(html|css)$/.test(f) && f !== '404.html')) {
    const text = await readFile(resolve(root,file),'utf8');
    const refs = [...text.matchAll(/(?:\b(?:src|href)=["']|url\(\s*["']?)([^\s"'<>\)]+)/g)].map(m => m[1]);
    for (const ref of refs) {
      if (/^(?:https?:|data:|#|\/\/)/.test(ref)) continue;
      const url = new URL(ref, origin + base + file);
      assert(url.pathname.startsWith(base), `unscoped asset/link in ${file}: ${ref}`);
      assert.equal((await fetch(url)).status, 200, `${file}: ${ref}`); resources++;
    }
  }
  const scripts = await Promise.all(files.filter(f => f.endsWith('.js')).map(async file => {
    const source = await readFile(resolve(root,file),'utf8');
    for (const specifier of localJsModuleSpecifiers(source)) {
      const url = new URL(specifier, origin + base + file);
      assert(url.pathname.startsWith(base), `unscoped JavaScript import in ${file}: ${specifier}`);
      assert.equal((await fetch(url)).status, 200, `${file} import: ${specifier}`); resources++;
    }
    return source;
  }));
  const javascript = scripts.join('\n');
  assert(javascript.includes(base + 'catalog.json'), 'built catalog fetch uses deployment base');
  assert(javascript.includes(base + 'photos/'), 'built photo data uses deployment base');
  assert(javascript.includes(base + 'map/'), 'built dynamic navigation uses deployment base');
  assert(javascript.includes(base + 'heritage/'), 'built heritage reciprocal navigation uses deployment base');
  for (const file of files.filter(f => /\.(webp|ttf|svg|json)$/.test(f))) {
    assert.equal((await fetch(origin + base + file)).status, 200, file); resources++;
  }
  assert.equal((await fetch(origin + base + 'unknown-route?camera=demo')).status, 404);
  assert.equal((await fetch(origin + base + 'places/20/')).status, 200, 'Nagano detail page');
  assert.match(await readFile(resolve(root,'404.html'),'utf8'), /name="robots" content="noindex"/);
  console.log(`PASS: ${routes} route URLs; ${resources} asset/link requests; catalog, fonts, local media, boundaries and 404 fallback.`);
  console.log(`Verified built front-end URL: ${origin}${base}?camera=demo#regions`);
  console.log(`Verified deep link: ${origin}${base}map/all?pref=13&camera=demo#main`);
  console.log(`Verified heritage deep link: ${heritageDeepLink.href}`);
} finally {
  await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done()));
}
