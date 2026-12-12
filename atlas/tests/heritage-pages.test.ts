// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import ts from 'typescript';
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {scopePagesSource,pagesRoutes} from '../scripts/pages-plugin';
import {resolveAtlasRoute} from '../src/place-route';
import {publicShareUrl,registerShareHeritageSites} from '../src/share-site';
import {fixture} from './fixtures/heritage';
import {appPathname} from '../src/pages-path';
import {buildSocialPage} from '../scripts/social-preview';

describe('heritage stays in original deployment',()=>{
  it.each(['/','/repo/','/Japan-live-camera/atlas/'])('resolves direct selected-site links and reciprocal URLs with base %s',base=>{
    const url=new URL(`${base}heritage/?site=1418&pref=22`,'https://example.test');
    expect(resolveAtlasRoute(appPathname(url.pathname,base),url.searchParams).kind).toBe('heritage');
    expect(url.search).toBe('?site=1418&pref=22');
    const source=scopePagesSource(readFileSync('src/heritage-data.ts','utf8'),'heritage-data.ts',base,readdirSync('public'));
    const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
    const exports:Record<string,any>={};
    runInNewContext(compiled,{exports,URL,require:(name:string)=>name.includes('world-heritage')?{default:{asOf:'',sites:[]}}:{prefectureByCode:()=>true}});
    expect(exports.heritageCountyHref({id:'1418'},'22')).toBe(`${base}places/22/#world-heritage-1418`);
    expect(exports.heritageMapHref({id:'1418'},'22')).toBe(`${base}heritage/?site=1418&pref=22`);
  });
  it('preserves original public sharing for validated heritage links without leaking free text',()=>{
    registerShareHeritageSites(fixture.sites);
    const shared=new URL(publicShareUrl(new URL('https://preview.test/heritage/?site=1418&pref=22&q=private')));
    expect(shared.pathname).toContain('/heritage/');expect(shared.search).toBe('?site=1418&pref=22');
    expect(publicShareUrl(new URL('https://preview.test/places/22/#world-heritage-1418'))).toContain('#world-heritage-1418');
    expect(publicShareUrl(new URL('https://preview.test/places/20/#world-heritage-1418'))).not.toContain('#world-heritage-1418');
  });
  it('emits a real static deep route with heritage-specific title and canonical metadata',()=>{
    expect(pagesRoutes()).toContain('heritage');
    const html=buildSocialPage('<html><head><title>Original</title></head><body></body></html>','heritage','https://example.test/repo/');
    expect(html).toContain('日本世界遺產地圖｜日本在望');
    expect(html).toContain('href="https://example.test/repo/heritage/"');
  });
  it('keeps the county directory separate from the independent heritage and feature navigation',()=>{
    const main=readFileSync('src/main.ts','utf8');const directory=readFileSync('src/prefecture-directory.ts','utf8');const home=readFileSync('src/home.ts','utf8');
    expect(main).toContain('href="/map/all"');expect(main).toContain('href="/heritage/"');
    expect(directory).not.toContain('directory-heritage-link');
    expect(home).toMatch(/home-feature-links[\s\S]*日本世界遺產地圖[\s\S]*日本吉祥物目錄[\s\S]*日本百名山/);
    for(const file of ['main.ts','home.ts','heritage-map.ts','heritage-details.ts','prefecture-directory.ts']){
      const result=scopePagesSource(readFileSync(`src/${file}`,'utf8'),file,'/repo/',readdirSync('public'));
      expect(result).not.toMatch(/(?:href|src)=["']\/(?!repo)/);
    }
  });
});
