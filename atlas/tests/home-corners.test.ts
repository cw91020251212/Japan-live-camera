// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mountHome } from '../src/home';
import { unmountStreetGallery } from '../src/street-gallery';
import type { Catalog } from '../src/catalog';

const css = readFileSync('src/home-corners.css', 'utf8');
const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]+)\}/g)]
  .map(([, selector, declarations]) => ({ selector: selector.trim(), declarations }));
const catalog: Catalog = JSON.parse(readFileSync('public/catalog.json', 'utf8'));
let root: HTMLElement;

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '', '/');
  document.body.innerHTML = '<header><button>Header</button></header><main class="home-main"></main><dialog><button>Dialog</button></dialog>';
  root = document.querySelector('main')!;
  mountHome(root, catalog);
});
afterEach(() => {
  unmountStreetGallery(root.querySelector<HTMLElement>('.hero-scene')!);
  delete document.documentElement.dataset.readingSize;
  root.remove();
});
const rounded = (element: Element) => rules.some(rule =>
  rule.declarations.includes('border-radius:') && element.matches(rule.selector));

describe('home-body corner layer', () => {
  it('loads last after home styles and component imports', () => {
    const source = readFileSync('src/home.ts', 'utf8');
    const cornerImport = source.indexOf("import './home-corners.css'");
    for (const dependency of ['home-reading.css', 'home-secondary-type.css', 'home-edition.css', 'home-search.css', 'prefecture-directory', 'featured-covers']) {
      expect(cornerImport).toBeGreaterThan(source.indexOf(dependency));
    }
    expect([...source.matchAll(/import ['"]([^'"]+\.css)['"]/g)].at(-1)?.[1]).toBe('./home-corners.css');
  });

  it('uses shared tokens and changes only corners and safe overflow', () => {
    expect(css).toContain('var(--atlas-radius-control)');
    expect(css).toContain('var(--atlas-radius-panel)');
    expect(css).toContain('var(--atlas-radius-inner)');
    rules.forEach(rule => {
      rule.selector.split(/,\s*\n/).forEach(selector => expect(selector).toMatch(/^\.home-main /));
      rule.declarations.split(';').filter(part => part.trim()).forEach(declaration => {
        expect(declaration.trim()).toMatch(/^(border-radius|overflow):/);
      });
    });
    expect(css).not.toMatch(/data-reading-size|font-size:|padding:|margin:|background:|object-fit:|background-position:|url\(/);
  });

  it('joins the outside corners on the photo and caption where the phone layout switches to two columns', () => {
    const width = '@media (max-width: 650px)';
    expect(readFileSync('src/explore-priority.css', 'utf8').split(width)[1]).toContain('grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr)');
    const phone = css.split(width)[1];
    expect(phone).toMatch(/\.yt-poster-list\s*\{\s*border-radius: var\(--atlas-radius-panel\) 0 0 var\(--atlas-radius-panel\)/);
    expect(phone).toMatch(/\.featured-caption\s*\{\s*border-radius: 0 var\(--atlas-radius-panel\) var\(--atlas-radius-panel\) 0/);
  });

  it.each(['small', 'large', 'xl'])('covers actual controls and posters at root size %s without touching artwork or chrome', size => {
    document.documentElement.dataset.readingSize = size;
    root.querySelector('.spot-search')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const surfaces = root.querySelectorAll('.hero-scene, .hero-picture, .hero-caption, .spot-search, .spot-search input, .spot-search button, .hero-caption button, .hero-caption select, .result-box, .result-head, .close-result, .match-row > a:first-child, .match-poster, .more-matches, .chapter-picker select, .prefecture-search > div, .prefecture-search input, .prefecture-search button, .directory-search-disclosure summary, .directory-clear, .chapter-navigation button, .prefecture-list a, .featured-cover-grid a, .featured-cover-grid .yt-poster-list, .featured-caption');
    expect(surfaces.length).toBeGreaterThan(30);
    surfaces.forEach(element => expect(rounded(element), element.outerHTML.slice(0, 160)).toBe(true));
    document.querySelectorAll('header button, dialog button').forEach(element => expect(rounded(element)).toBe(false));
    root.querySelectorAll('svg, .match-icon, .gallery-counter, .prefecture-directory, .featured-covers').forEach(element => expect(rounded(element)).toBe(false));
  });

  it('keeps focus outside interactive containers and clips only the photograph transition', () => {
    for (const selector of ['.hero-scene', '.result-box', '.featured-cover-grid a']) {
      const element = root.querySelector(selector)!;
      expect(rules.some(rule => element.matches(rule.selector) && /overflow: visible/.test(rule.declarations))).toBe(true);
    }
    expect(rules.filter(rule => /overflow: hidden/.test(rule.declarations))).toHaveLength(1);
    expect(rules.find(rule => /overflow: hidden/.test(rule.declarations))?.selector).toBe('.home-main .hero .hero-picture');
    expect(root.querySelector('.hero-picture button, .hero-picture select')).toBeNull();
    expect(rules.find(rule => rule.selector === '.home-main .prefecture-directory .prefecture-list a')?.declarations).toContain('var(--atlas-radius-inner) var(--atlas-radius-inner) 0 0');
  });
});
