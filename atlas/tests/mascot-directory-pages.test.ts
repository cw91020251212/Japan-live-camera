import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {pagesRoutes,scopePagesSource} from '../scripts/pages-plugin';
import {buildSocialPage} from '../scripts/social-preview';
import {resolveAtlasRoute} from '../src/place-route';
import {appPathname} from '../src/pages-path';
describe('mascot directory original deployment integration',()=>{
  it.each(['/','/repo/','/Japan-live-camera/atlas/'])('resolves independent query route with BASE %s',base=>{
    const url=new URL(`${base}mascots/?q=Kumamon&pref=43`,'https://example.test');
    expect(resolveAtlasRoute(appPathname(url.pathname,base),url.searchParams)).toEqual({kind:'mascots'});
    expect(url.searchParams.get('q')).toBe('Kumamon');expect(url.searchParams.get('pref')).toBe('43');
    const main=scopePagesSource(readFileSync('src/main.ts','utf8'),'main.ts',base,readdirSync('public'));
    expect(main).toContain('href="${import.meta.env.BASE_URL}mascots/"');expect(main).toContain(`href="${base}heritage/"`);expect(main).toContain(`href="${base}map/all"`);
    const home=scopePagesSource(readFileSync('src/home.ts','utf8'),'home.ts',base,readdirSync('public'));
    expect(home).toContain('href="${import.meta.env.BASE_URL}heritage/"');
    expect(home).toContain('href="${import.meta.env.BASE_URL}mascots/"');
    expect(home).toContain('href="${import.meta.env.BASE_URL}mountains/"');
    const module=scopePagesSource(readFileSync('src/mascot-directory.ts','utf8'),'mascot-directory.ts',base,readdirSync('public'));
    expect(module).toContain("${import.meta.env.BASE_URL}mascots/");expect(module).toContain("travelPassageHref(entry.code,travelAnchor('guide',entry.articleTitle))");
  });
  it('emits real static mascot page with independent canonical metadata alongside existing route set',()=>{
    expect(pagesRoutes()).toContain('mascots');expect(pagesRoutes()).toContain('heritage');expect(pagesRoutes()).toContain('prefecture-map');expect(pagesRoutes()).toContain('places/43');expect(pagesRoutes()).toContain('map/all');
    const html=buildSocialPage('<html><head><title>Original</title></head><body></body></html>','mascots','https://example.test/repo/');expect(html).toContain('日本吉祥物目錄｜日本在望');expect(html).toContain('href="https://example.test/repo/mascots/"');
  });
  it('lazily imports large directory only on dedicated route before camera catalogue fetch',()=>{
    const main=readFileSync('src/main.ts','utf8');expect(main).toContain("await import('./mascot-directory')");expect(main.indexOf("if(route.kind==='mascots')")).toBeLessThan(main.indexOf("const response=await fetch"));
    expect(readFileSync('src/home.ts','utf8')).not.toContain("from './mascot-directory'");
    const directory=readFileSync('src/prefecture-directory.ts','utf8');
    expect(directory).not.toMatch(/directory-(?:heritage|mascot)-link/);
    const home=readFileSync('src/home.ts','utf8');
    expect(home).toMatch(/home-feature-links[\s\S]*日本世界遺產地圖[\s\S]*日本吉祥物目錄[\s\S]*日本百名山/);
  });
  it('keeps preview data out of the initial Mascot static import graph',()=>{
    const directory=readFileSync('src/mascot-directory.ts','utf8');
    expect(directory).toContain("import('./mascot-previews')");
    expect(directory).not.toMatch(/import\s*\{\s*appendMascotPreview\s*\}\s*from/);
    const preview=readFileSync('src/mascot-previews.ts','utf8');
    expect(preview).toContain("from './mascot-preview-source'");
    const split=readFileSync('scripts/data-split-plugin.ts','utf8');
    expect(split).toContain('virtual:mascot-preview-compiled');
    const pages=readFileSync('scripts/pages-plugin.ts','utf8');
    expect(pages).toContain('for (const dep of meta.imports) visit(dep)');
  });
});
