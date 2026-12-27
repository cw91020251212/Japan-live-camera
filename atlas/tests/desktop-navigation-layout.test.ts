import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';

const home=readFileSync('src/home-header.css','utf8');
const map=readFileSync('src/map-header.css','utf8');
const main=readFileSync('src/main.ts','utf8');
const back=readFileSync('src/site-back.css','utf8');
const prefecture=readFileSync('src/prefecture-page.css','utf8');
const onsenIcon=readFileSync('src/onsen-icon.css','utf8');

describe('responsive desktop primary navigation',()=>{
  it('keeps homepage destinations in a collapsed menu while map pages retain their two-row layout',()=>{
    expect(home).toContain('@media (min-width: 761px)');
    expect(map).toContain('@media (min-width: 769px)');
    expect(home).toContain("grid-template-areas: 'brand menu'");
    expect(home).toContain('.site-header.home-site-header .nav-row[hidden] { display: none !important; }');
    expect(home).toContain('.site-header.home-site-header > .header-inner > .share-trigger { display: none; }');
    expect(map).toContain("grid-template-areas: 'brand reading share guide' 'nav nav nav nav'");
    expect(map).toContain('nav .share-home-trigger { white-space: nowrap; }');
    expect(main).toContain('<a href="/heritage/"');
    expect(main).toContain("href=\"${import.meta.env.BASE_URL}mountains/\"");
    expect(main).toContain('shareHomeButtonMarkup');
  });
  it('uses the supplied hot-spring image for the primary navigation entry',()=>{
    expect(main).toContain('class="onsen-feature-icon"');
    expect(main).toContain('icons/onsen-nav-icon.jpg');
    expect(readFileSync('public/icons/onsen-nav-icon.jpg').subarray(0,3).toString('hex')).toBe('ffd8ff');
    expect(onsenIcon).not.toContain('.onsen-feature-icon { display: none; }');
    expect(onsenIcon).toContain('.site-header nav a[href$="/heritage/"] > svg { color: #7b6a42; }');
    expect(onsenIcon).toContain('.site-header nav a[href$="/mountains/"] > svg { color: #4f8066; }');
    expect(onsenIcon).toContain('.site-header nav a[href$="/castles/"] > svg { color: #8b5c3d; }');
  });
  it('preserves the existing mobile collapse breakpoints and font sizes',()=>{
    expect(home).toContain('@media (max-width: 760px)');
    expect(map).toContain('@media (max-width: 768px)');
    expect(home).toContain('font-size: 1.1rem');
    expect(map).toContain('font-size: 1rem');
  });
  it('keeps a persistent desktop history back action outside page mount roots',()=>{
    expect(main).toContain('site-history-back-button');
    expect(main).toContain("if(history.length>1)history.back()");
    expect(main).toContain('else location.assign(indexHref)');
    expect(back).toContain('@media (max-width: 768px)');
    expect(back).toContain('.site-history-back { display: none; }');
    expect(prefecture).toContain('@media (min-width: 761px)');
    expect(prefecture).toContain('.pf-page { width: min(1440px, calc(100% - 3rem)); }');
    expect(prefecture).toContain('.pf-page .pf-tokyo-core-photo,');
  });
});
