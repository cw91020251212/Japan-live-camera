import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';

const home=readFileSync('src/home-header.css','utf8');
const map=readFileSync('src/map-header.css','utf8');
const main=readFileSync('src/main.ts','utf8');

describe('responsive desktop primary navigation',()=>{
  it('keeps the direct mountain and heritage destinations in a legible two-row layout',()=>{
    expect(home).toContain('@media (min-width: 761px)');
    expect(map).toContain('@media (min-width: 769px)');
    for(const css of [home,map]){
      expect(css).toContain("grid-template-areas: 'brand reading share guide' 'nav nav nav nav'");
      expect(css).toContain('nav .share-home-trigger { white-space: nowrap; }');
    }
    expect(main).toContain('<a href="/heritage/"');
    expect(main).toContain("href=\"${import.meta.env.BASE_URL}mountains/\"");
    expect(main).toContain('shareHomeButtonMarkup');
  });
  it('preserves the existing mobile collapse breakpoints and font sizes',()=>{
    expect(home).toContain('@media (max-width: 760px)');
    expect(map).toContain('@media (max-width: 768px)');
    expect(home).toContain('font-size: 1.1rem');
    expect(map).toContain('font-size: 1rem');
  });
});
