// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountHome } from '../src/home';
import { getGalleryPreferences } from '../src/memory';
import { seasonalPhotos } from '../src/seasonal-photos';
import { unmountStreetGallery } from '../src/street-gallery';
import type { Catalog } from '../src/catalog';

const catalog: Catalog = JSON.parse(readFileSync('public/catalog.json', 'utf8'));
let root: HTMLElement;
let media: { matches: boolean; addEventListener: ReturnType<typeof vi.fn> };
let onBreakpoint: () => void;
const panel = () => root.querySelector<HTMLElement>('.gallery-tools')!;
const trigger = () => root.querySelector<HTMLButtonElement>('.gallery-disclosure')!;
const pause = () => root.querySelector<HTMLButtonElement>('[data-gallery-toggle]')!;
const season = () => root.querySelector<HTMLSelectElement>('[data-gallery-season]')!;
function mount() {
  document.body.innerHTML = '<main class="home-main"></main>';
  root = document.querySelector('main')!;
  mountHome(root, catalog);
}
beforeEach(() => {
  localStorage.clear();
  media = { matches: true, addEventListener: vi.fn((_event, callback) => { onBreakpoint = callback; }) };
  vi.stubGlobal('matchMedia', vi.fn((query: string) => query.includes('929.98') || query.includes('prefers-reduced-motion') ? media : undefined));
  mount();
});
afterEach(() => {
  unmountStreetGallery(root.querySelector<HTMLElement>('.hero-scene')!);
  root.remove();
  vi.unstubAllGlobals();
});

describe('mobile gallery disclosure', () => {
  it('starts with only a compact caption, recognisable album entry and one pause control', () => {
    expect(panel().hidden).toBe(true);
    expect(trigger().textContent).toBe('');
    expect(trigger().querySelector('svg path')).not.toBeNull();
    expect(trigger().getAttribute('aria-label')).toBe('開啟相簿');
    expect(trigger().getAttribute('aria-controls')).toBe(panel().id);
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    const description = root.querySelector('.photo-description')!;
    expect(description.querySelector('.gallery-count-mobile, .gallery-counter')).toBeNull();
    expect(description.querySelector('.photo-note')).toBeNull();
    expect(description.querySelector('.gallery-season-caption')?.hasAttribute('hidden')).toBe(true);
    expect(pause().closest('[hidden]')).toBeNull();
    expect(pause().getAttribute('title')).toBe('暫停輪播');
    expect(pause().dataset.galleryAction).toBe('pause');
    expect(root.querySelector<HTMLElement>('.hero-scene')?.dataset.galleryPlaying).toBe('true');
    expect(pause().querySelector('.gallery-toggle-play')).not.toBeNull();
    expect(pause().querySelector('.gallery-toggle-pause')).not.toBeNull();
    expect(root.querySelectorAll('[data-gallery-toggle]')).toHaveLength(1);
    expect(root.querySelectorAll('[data-gallery-season]')).toHaveLength(1);
    expect(root.querySelectorAll('.gallery-counter')).toHaveLength(1);
    expect(panel().querySelectorAll('[data-shift]')).toHaveLength(2);
  });

  it('opens in document flow, enters the season selector and closes with Escape restoring focus', () => {
    const input = root.querySelector<HTMLInputElement>('#spot')!;
    input.value = '東京';
    input.dispatchEvent(new Event('input'));
    trigger().click();
    expect(panel().hidden).toBe(false);
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(trigger().getAttribute('aria-label')).toBe('收合相簿');
    expect(document.activeElement).toBe(season());
    season().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(panel().hidden).toBe(true);
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(trigger().getAttribute('aria-label')).toBe('開啟相簿');
    expect(document.activeElement).toBe(trigger());
    expect(root.querySelector<HTMLElement>('.result-box')!.hidden).toBe(false);
    trigger().click();
    trigger().click();
    expect(panel().hidden).toBe(true);
  });

  it('preserves filtered counts, navigation and saved preferences across disclosure and remount', () => {
    trigger().click();
    season().value = 'winter';
    season().dispatchEvent(new Event('change', { bubbles: true }));
    const total = String(seasonalPhotos.filter(photo => photo.season === 'winter').length).padStart(2, '0');
    expect(root.querySelector('.photo-total')?.textContent).toBe(total);
    root.querySelector<HTMLButtonElement>('[data-shift="1"]')!.click();
    expect(root.querySelector('.gallery-counter b')?.textContent).toBe('02');
    trigger().click();
    pause().click(); // Keyboard entry paused the gallery; resume then explicitly save pause.
    pause().click();
    expect(getGalleryPreferences()).toEqual({ season: 'winter', paused: true });
    unmountStreetGallery(root.querySelector<HTMLElement>('.hero-scene')!);
    mount();
    expect(panel().hidden).toBe(true);
    expect(season().value).toBe('winter');
    expect(root.querySelector('.photo-total')?.textContent).toBe(total);
    expect(pause().getAttribute('aria-label')).toBe('播放輪播');
    expect(pause().getAttribute('title')).toBe('播放輪播');
  });

  it('keeps all original controls available on wide screens and restores focus when narrowing', () => {
    media.matches = false;
    onBreakpoint();
    expect(panel().hidden).toBe(false);
    season().focus();
    media.matches = true;
    onBreakpoint();
    expect(panel().hidden).toBe(true);
    expect(document.activeElement).toBe(trigger());
    trigger().click();
    media.matches = false;
    onBreakpoint();
    expect(panel().hidden).toBe(false);
    media.matches = true;
    onBreakpoint();
    expect(panel().hidden).toBe(false);
  });

  it('defines a light wrapping caption, compact 28px controls, and a single expanded counter (static CSS contract)', () => {
    const css = readFileSync('src/home-reading.css', 'utf8');
    expect(css).toContain('grid-template-columns: minmax(0, 1fr) auto');
    expect(css).toContain('min-height: 28px; min-width: 28px;');
    expect(css).toContain('.gallery-tools[hidden] { display: none !important; }');
    expect(css).toMatch(/\.hero-caption \{ padding: \.05rem \.45rem; background: #f1f1e9; color: #252b25;/);
    expect(css).toContain('.gallery-season-caption[hidden] { display: none !important; }');
    expect(css).toContain('.gallery-toggle-play');
    expect(css).toContain('.gallery-toggle-pause');
    expect(css).not.toContain('.gallery-count-mobile { display: inline;');
    expect(css).not.toContain('.photo-switch .gallery-counter { display: none; }');
    expect(css).toContain('grid-column: 1 / -1; grid-row: 2;');
    expect(css).toContain('flex-wrap: wrap; align-items: center; justify-content: space-between;');
    expect(css).toContain('display: flex; flex-wrap: nowrap; align-items: center;');
    expect(css).toContain('grid-column: auto; grid-row: auto; flex: 0 0 auto; border-top: 0;');
  });
});
