// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { mountHome } from '../src/home';
import { rememberOfficialYoutube } from '../src/youtube-preference';
import type { Catalog } from '../src/catalog';

const catalog: Catalog = JSON.parse(readFileSync('public/catalog.json', 'utf8'));
let root: HTMLElement;
let input: HTMLInputElement;
let results: HTMLElement;
beforeEach(() => {
  localStorage.clear();
  history.replaceState({}, '', '/');
  document.body.innerHTML = '<main class="home-main"></main>';
  root = document.querySelector('main')!;
  mountHome(root, catalog);
  input = root.querySelector('#spot')!;
  results = root.querySelector('.result-box')!;
});

function query(value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

describe('homepage reading and keyboard access', () => {
  it('keeps search and primary navigation outside the photograph', () => {
    expect(root.querySelector('.hero-inner .spot-search')).not.toBeNull();
    expect(root.querySelector('.hero-scene .spot-search')).toBeNull();
    expect(results.parentElement?.classList.contains('hero-inner')).toBe(true);
    expect(root.querySelectorAll('.hero-inner [data-directory-entry]')).toHaveLength(0);
    expect(root.querySelectorAll('h2#regions')).toHaveLength(1);
    expect(root.querySelectorAll('.directory-atlas-link')).toHaveLength(1);
    expect(root.querySelectorAll('.directory-mount .directory-heritage-link, .directory-mount .directory-mascot-link')).toHaveLength(0);
    const featureSection = root.querySelector<HTMLElement>('.home-feature-links')!;
    expect(featureSection.previousElementSibling).toBe(root.querySelector('.directory-mount'));
    expect(featureSection.querySelector('h2')?.textContent).toBe('更多探索功能');
    expect(Array.from(featureSection.querySelectorAll('a')).map(link => [link.textContent, link.getAttribute('href')])).toEqual([
      ['日本世界遺產地圖', `${import.meta.env.BASE_URL}heritage/`],
      ['日本歷史疆界地圖', `${import.meta.env.BASE_URL}history/`],
      ['日本吉祥物目錄', `${import.meta.env.BASE_URL}mascots/`],
      ['日本百名山', `${import.meta.env.BASE_URL}mountains/`],
      ['日本溫泉地圖', `${import.meta.env.BASE_URL}onsen/`],
      ['日本名城', `${import.meta.env.BASE_URL}castles/`],
    ]);
    const onsenEntry = featureSection.querySelector<HTMLAnchorElement>('a[href$="onsen/"]');
    expect(onsenEntry?.querySelector('img.onsen-feature-icon')?.getAttribute('src')).toBe(`${import.meta.env.BASE_URL}icons/onsen-nav-icon.jpg`);
    expect(onsenEntry?.querySelector('img')?.getAttribute('alt')).toBe('');
    expect(root.querySelectorAll('a[href^="/places/01"]')).toHaveLength(1);
    expect(root.querySelector('.hero-inner .home-map-entry')?.getAttribute('href')).toBe('/map/all');
    expect(root.querySelector('.directory-map')).toBeNull();
    expect(root.querySelectorAll('.home-start a')).toHaveLength(1);
    expect(root.querySelectorAll('.home-start .home-map-entry')).toHaveLength(1);
    expect(root.querySelector('.home-mascot-entry')).toBeNull();
    expect(root.querySelector('.hero-inner a[href$="mascots/"]')).toBeNull();
    expect(root.querySelectorAll('.regional .prefecture-list a')).toHaveLength(7);
    expect(root.querySelector('.regional')?.getAttribute('aria-labelledby')).toBe('regions');
    expect(root.querySelector('.map-banner')).toBeNull();
    expect(root.querySelector('.photo-note')).toBeNull();
    expect(root.querySelector('.gallery-disclosure svg path')).not.toBeNull();
    expect(root.querySelector('.gallery-play-toggle .gallery-toggle-play')).not.toBeNull();
    expect(root.querySelector('.gallery-play-toggle .gallery-toggle-pause')).not.toBeNull();
  });

  it('houses every gallery control in the caption after the picture, never on the image', () => {
    const picture = root.querySelector('.hero-picture')!;
    const caption = root.querySelector('.hero-caption')!;
    expect(picture.nextElementSibling).toBe(caption);
    const controls = root.querySelectorAll('.hero-scene :is(button, select)');
    expect(controls).toHaveLength(5);
    controls.forEach(control => {
      expect(control.closest('.gallery-tools, .gallery-summary')?.parentElement).toBe(caption);
      expect(picture.contains(control)).toBe(false);
    });
    expect(root.querySelectorAll('[data-gallery-season]')).toHaveLength(1);
    expect(root.querySelectorAll('[data-gallery-toggle]')).toHaveLength(1);
  });

  it('announces expansion and supports keyboard entry and dismissal', () => {
    expect(input.getAttribute('aria-controls')).toBe(results.id);
    expect(input.getAttribute('aria-expanded')).toBe('false');
    query('東京');
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(results.querySelector('[role="status"]')).not.toBeNull();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
    expect(document.activeElement).toBe(results.querySelector('.match-list a'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(results.hidden).toBe(true);
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(input);
  });

  it('submits all cameras, focuses a result, and focuses the first newly added match', () => {
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(document.activeElement).toBe(results.querySelector('.match-list a'));
    const oldCount = results.querySelectorAll('.match-row').length;
    results.querySelector<HTMLButtonElement>('.more-matches')!.click();
    expect(results.querySelectorAll('.match-row').length).toBeGreaterThan(oldCount);
    expect(document.activeElement).toBe(results.querySelectorAll('.match-row > a:first-child')[oldCount]);
  });

  it('provides an explicit close control even when no results match', () => {
    query('xxx-no-matching-place');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const close = results.querySelector<HTMLButtonElement>('.close-result')!;
    expect(document.activeElement).toBe(close);
    expect(close.textContent).toContain('關閉');
    close.click();
    expect(results.hidden).toBe(true);
    expect(document.activeElement).toBe(input);
  });

  it('puts independent features below the directory before secondary covers and revisit links', () => {
    const directory = root.querySelector('.directory-mount')!;
    const features = root.querySelector('.home-feature-links')!;
    const resume = root.querySelector('.resume-last')!;
    const covers = root.querySelector('.featured-covers')!;
    expect(directory.nextElementSibling).toBe(features);
    expect(features.nextElementSibling).toBe(resume);
    expect(resume.nextElementSibling).toBe(covers);
    expect(root.querySelector('.popular,[data-view],.region-grid')).toBeNull();
  });

  it('retains official YouTube links for remembered viewing preference', () => {
    rememberOfficialYoutube(true);
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const links = results.querySelectorAll<HTMLAnchorElement>('.match-youtube');
    expect(links.length).toBeGreaterThan(0);
    links.forEach(link => {
      expect(link.href).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=/);
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noopener');
    });
  });

  it('defines a scoped rem reading layer and document-flow results (static CSS contract)', () => {
    const css = readFileSync('src/home-reading.css', 'utf8');
    expect(css).toMatch(/\.home-main \.result-box\s*\{\s*position: static;/);
    expect(css).toMatch(/\.home-main button\s*\{ min-height: 2\.4rem;/);
    const directoryCss = readFileSync('src/prefecture-directory.css', 'utf8');
    expect(directoryCss).toContain("html[data-reading-size='xl'] .home-main .prefecture-search input");
    expect(directoryCss).toContain('min-height: 44px; min-width: 44px;');
    expect(css).toContain('white-space: normal;');
    expect(css).not.toMatch(/font-size:\s*\d+px/);
  });
});
