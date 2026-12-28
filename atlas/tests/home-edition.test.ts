// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mountHome } from '../src/home';
import { unmountStreetGallery } from '../src/street-gallery';
import type { Catalog } from '../src/catalog';

const catalog: Catalog = JSON.parse(readFileSync('public/catalog.json', 'utf8'));
const css = readFileSync('src/home-edition.css', 'utf8');
const readingCss = readFileSync('src/home-reading.css', 'utf8');
let root: HTMLElement;
beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '', '/');
  document.body.innerHTML = '<main class="home-main"></main>';
  root = document.querySelector('main')!;
  mountHome(root, catalog);
});
afterEach(() => {
  unmountStreetGallery(root.querySelector<HTMLElement>('.hero-scene')!);
  root.remove();
});

describe('photo-first homepage edition', () => {
  it('loads the final edition after the existing homepage and directory layers', () => {
    const source = readFileSync('src/home.ts', 'utf8');
    const edition = source.indexOf("import './home-edition.css'");
    expect(edition).toBeGreaterThan(source.indexOf("import './home-reading.css'"));
    expect(edition).toBeGreaterThan(source.indexOf("import './home-secondary-type.css'"));
    expect(edition).toBeGreaterThan(source.indexOf("from './prefecture-directory'"));
  });

  it('leads with photography in source and CSS, with every control after the image', () => {
    const hero = root.querySelector('.hero')!;
    const scene = root.querySelector('.hero-scene')!;
    const picture = root.querySelector('.hero-picture')!;
    const caption = root.querySelector('.hero-caption')!;
    expect(hero.firstElementChild).toBe(scene);
    expect(picture.nextElementSibling).toBe(caption);
    expect(picture.textContent).toBe('');
    expect(picture.querySelector('button, select, a, input')).toBeNull();
    expect(scene.nextElementSibling?.classList.contains('hero-inner')).toBe(true);
    expect(css).toMatch(/\.home-main \.hero\.hero\s*\{\s*display: block;/);
    expect(css).toMatch(/\.home-main \.hero \.hero-caption\s*\{\s*position: static;/);
    expect(css).toMatch(/\.hero:has\(\.result-box:not\(\[hidden\]\)\) \.hero-scene\s*\{\s*position: relative;/);
  });

  it('preserves map entrances, IDs, labels and gallery controls without new copy', () => {
    expect(root.querySelector('.home-editorial-intro h1')?.id).toBe('hero-title');
    const mapEntry=root.querySelector<HTMLAnchorElement>('.home-editorial-intro .home-map-entry')!;
    expect(mapEntry.getAttribute('href')).toBe('/map/all');
    expect(Array.from(mapEntry.querySelector('.home-map-entry-label')!.children).map(child=>child.textContent)).toEqual(['LIVE CAM','全國鏡頭地圖']);
    expect(mapEntry.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.spot-search > svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(readingCss).toContain('.home-main .spot-search > svg');
    expect(css).toContain('flex-wrap: nowrap;');
    expect(css).toContain('align-items: baseline;');
    expect(css).toContain('.home-map-entry > svg');
    expect(css).toContain('.live-cam-label { color: #f4d35e; }');
    expect(css).toContain('border-bottom: 1px solid currentColor;');
    expect(css).toContain('text-decoration: none;');
    expect(root.querySelector('.home-camera-search label')?.getAttribute('for')).toBe('spot');
    expect(root.querySelector('#spot')?.getAttribute('aria-describedby')).toBe('search-hint');
    expect(root.querySelector('#home-search-results')?.parentElement?.className).toBe('hero-inner');
    expect(root.querySelector('.directory-atlas-link')?.getAttribute('href')).toBe('/prefecture-map?area=north');
    expect(root.querySelectorAll('.hero-caption :is(button,select)')).toHaveLength(5);
    expect(root.querySelectorAll('h2')).toHaveLength(4);
    expect(root.querySelector('#regions')?.textContent).toBe('選都道府縣');
    const featureLinks = root.querySelector('.home-feature-links')?.querySelectorAll('a');
    expect(featureLinks).toHaveLength(6);
    expect(featureLinks?.[1].textContent).toBe('日本歷史疆界地圖');
	  expect(featureLinks?.[1].getAttribute('href')).toBe(`${import.meta.env.BASE_URL}history/`);
	  expect(featureLinks?.[4].getAttribute('href')).toBe(`${import.meta.env.BASE_URL}onsen/`);
	  expect(featureLinks?.[5].getAttribute('href')).toBe(`${import.meta.env.BASE_URL}castles/`);
	  const onsenIcon = featureLinks?.[4].querySelector('img.onsen-feature-icon');
	  expect(onsenIcon?.getAttribute('src')).toBe(`${import.meta.env.BASE_URL}icons/onsen-nav-icon.jpg`);
	  expect(onsenIcon?.getAttribute('alt')).toBe('');
	  expect(onsenIcon?.getAttribute('aria-hidden')).toBe('true');
	  expect(Array.from(featureLinks ?? []).map(link => link.querySelector('svg, img')?.getAttribute('aria-hidden'))).toEqual(['true','true','true','true','true','true']);
	  expect(Array.from(featureLinks ?? []).map(link => link.textContent?.trim())).toEqual(['日本世界遺產地圖','日本歷史疆界地圖','日本吉祥物目錄','日本百名山','日本溫泉地圖','日本名城']);
	  expect(root.querySelector('#cover-heading')?.textContent).toBe('幾個街頭片刻');
  });

  it('keeps the two mobile gallery icons compact so the photo location has caption width', () => {
    expect(root.querySelectorAll('.gallery-summary button')).toHaveLength(2);
    expect(css).toMatch(/\.home-main \.hero-caption \.gallery-summary button\s*\{[^}]*width: 26px;[^}]*height: 26px;[^}]*min-width: 26px;[^}]*min-height: 26px;/s);
    expect(css).toMatch(/\.home-main \.hero-caption \.gallery-summary button svg\s*\{\s*width: 16px;\s*height: 16px;/);
  });

  it('keeps the national camera entry visible below the heading on mobile', () => {
    expect(root.querySelector('.home-editorial-intro .home-start a')?.getAttribute('href')).toBe('/map/all');
    expect(css).not.toMatch(/\.home-main \.hero-inner \.home-start\s*,\s*\.home-main \.home-feature-links\s*\{\s*display:\s*none/);
  });

  it('uses minimal vertical padding on the carousel caption at all screen sizes', () => {
    const journalCss = readFileSync('src/journal-home.css', 'utf8');
    expect(journalCss).toMatch(/\.home-main \.hero \.hero-caption\s*\{[^}]*padding:\s*\.05rem \.85rem;/s);
  });

  it('defines wrapping escape routes at 320px for default and XL reading modes (CSS contract)', () => {
    const narrow = css.slice(css.indexOf('@media (max-width: 380px)'));
    expect(narrow).toContain('.photo-description { grid-column: 1; grid-row: 1; min-width: 0; }');
    expect(narrow).toContain('.gallery-summary { grid-column: 2; grid-row: 1; justify-self: end; flex-wrap: nowrap; }');
    expect(narrow).toContain('.gallery-tools { grid-column: 1 / -1; grid-row: 2; }');
    expect(narrow).toContain("html[data-reading-size='xl'] .home-main .hero .spot-search { flex-wrap: wrap; }");
    expect(narrow).toContain('.directory-atlas-link { white-space: normal; }');
    expect(css).toContain('grid-template-columns: minmax(0, 1fr) auto;');
    expect(css).toContain('.home-camera-search { min-width: 0; }');
    expect(css).toContain('.chapter-navigation > div { flex-wrap: wrap; }');
    expect(css).not.toMatch(/font-size:\s*\d+px/);
    expect(css).not.toMatch(/white-space:\s*nowrap|overflow-x:\s*hidden/);
  });

  it('adds no external assets, motion, shared chrome selectors or photo replacement', () => {
    expect(css).not.toMatch(/url\(|@import|@font-face|animation:|transition:|@keyframes|background-image:/);
    expect(css).not.toMatch(/\.site-header|\.site-foot|\.place-main|\.map-main|\.reading-dialog/);
    const rules = [...css.matchAll(/(?:^|\})\s*([^{}]+)\{/g)]
      .map(match => match[1].replace(/\/\*[\s\S]*?\*\//g, '').trim())
      .filter(selector => selector && !selector.startsWith('@'));
    // Top-level selector lists use line breaks; commas in :is() are not lists.
    rules.forEach(selector => selector.split(/,\s*\n/).forEach(part => expect(part).toContain('.home-main')));
    expect(root.querySelector('.hero-picture')?.getAttribute('style')).toContain('/photos/hero-shinjuku');
    expect(root.querySelectorAll('.featured-cover-grid > a, .featured-cover-grid > details')).toHaveLength(6);
  });

	  it('keeps the mobile homepage clean and shows Fuji photos without cover cropping', () => {
	    expect(css).toContain('background-size: contain;');
	    expect(css).toContain('background-repeat: no-repeat;');
	    expect(css).toContain('aspect-ratio: 3 / 2;');
    expect(css).toContain('.home-main .hero-inner .home-start');
    expect(css).toContain('.home-main .home-feature-links { display: none; }');
	    expect(readingCss).toContain('background-size: contain; background-repeat: no-repeat;');
	    expect(readingCss).toContain('.home-main .hero-picture::before');
	    expect(readingCss).toContain('filter: blur(18px);');
	    expect(readingCss).toContain('background-position: center center;');
	    expect(readingCss).toContain('.home-main .hero-picture::after');
	    expect(readingCss).not.toContain('background-image: var(--hero-desktop); background-size: cover;');
	  });
});
