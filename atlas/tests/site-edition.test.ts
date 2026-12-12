// @vitest-environment jsdom
import {readFileSync} from 'node:fs';
import {beforeEach, describe, expect, it, vi} from 'vitest';

vi.mock('../src/home', () => ({mountHome: vi.fn()}));
vi.mock('../src/prefecture-page', () => ({mountPrefecture: vi.fn()}));
vi.mock('../src/prefecture-atlas', () => ({mountPrefectureAtlas: vi.fn()}));
vi.mock('../src/map-page', () => ({mountMap: vi.fn()}));

beforeEach(() => {
  vi.resetModules();
  document.body.innerHTML = '<div id="app"></div>';
  vi.stubGlobal('matchMedia', vi.fn(() => ({matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn()})));
  vi.stubGlobal('fetch', vi.fn(async () => ({ok: true, json: async () => ({cameras: [], doors: []})})));
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
});

describe('website colophon', () => {
  it.each(['/', '/places/26/'])('credits the exact compilation byline below the content on %s', async path => {
    history.replaceState({}, '', path);
    await import('../src/main');
    const footer = document.querySelector('main + footer');
    expect(footer?.querySelector('.edition-byline')?.textContent).toBe('資料整理：Wong wai');
    expect(footer?.querySelector('.edition-name')?.textContent).toBe('日本在望');
    expect(document.querySelectorAll('.edition-byline')).toHaveLength(1);
    (footer?.querySelector<HTMLButtonElement>('.sources-trigger'))!.click();
    expect(document.querySelector<HTMLDialogElement>('.guide')?.open).toBe(true);
    expect(document.querySelector<HTMLDetailsElement>('.guide-sources')?.open).toBe(true);
  });
  it('opens and focuses the trip-planning references from the primary navigation', async () => {
    history.replaceState({}, '', '/');
    await import('../src/main');
    const entry = document.querySelector<HTMLButtonElement>('.trip-trigger');
    expect(entry?.textContent).toContain('行前資料');
    entry!.click();
    const dialog = document.querySelector<HTMLDialogElement>('.guide')!;
    const section = dialog.querySelector<HTMLDetailsElement>('.guide-trip')!;
    expect(dialog.open).toBe(true);
    expect(section.open).toBe(true);
    expect(document.activeElement).toBe(section.querySelector('summary'));
    const links = Array.from(section.querySelectorAll<HTMLAnchorElement>('a'));
    expect(links).toHaveLength(4);
    expect(links.map(link => link.href)).toEqual([
      'https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html',
      'https://www.japan.travel/en/events/',
      'https://www.soumu.go.jp/senkyo/senkyo_s/data/',
      'https://www.soumu.go.jp/senkyo/senkyo_s/links/senkan/index.html',
    ]);
    for (const link of links) {
      expect(link.href).toMatch(/^https:\/\//);
      expect(link.target).toBe('_blank');
      expect(link.rel).toBe('noopener noreferrer');
    }
    document.querySelector<HTMLButtonElement>('.guide-close')!.click();
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(document.querySelector('.home-menu-trigger'));
  });
  it('provides a native holiday folder in the menu and resets it when the mobile menu closes', async () => {
    history.replaceState({}, '', '/');
    await import('../src/main');
    const nav = document.querySelector('nav[aria-label="主要導覽"]')!;
    const folder = nav.querySelector<HTMLDetailsElement>('.holiday-folder')!;
    const summary = folder.querySelector('summary')!;
    const link = folder.querySelector<HTMLAnchorElement>('a')!;
    expect(folder.parentElement).toBe(nav);
    expect(summary.textContent).toBe('日本公眾假期');
    expect(folder.open).toBe(false);
    folder.open = true;
    expect(folder.open).toBe(true);
    expect(link.href).toBe('https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');

    const menu = document.querySelector<HTMLButtonElement>('.home-menu-trigger')!;
    menu.click();
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    expect(folder.open).toBe(true);
    menu.click();
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    expect(folder.open).toBe(false);
    menu.click();
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    expect(folder.open).toBe(false);
  });
  it.each(['/prefecture-map/', '/map/all/'])('keeps the %s map canvas free of a website footer', async path => {
    history.replaceState({}, '', path);
    await import('../src/main');
    expect(document.querySelector('footer, .map-main .edition-byline')).toBeNull();
    expect(document.querySelector('.guide .edition-map-byline')?.textContent).toBe('資料整理：Wong wai');
  });
  it.each(['photo-credits.html', 'public/audio/ja/credits.html'])('identifies the compilation credit separately from the individual media sources on %s', file => {
    const doc = new DOMParser().parseFromString(readFileSync(file, 'utf8'), 'text/html');
    expect(doc.querySelector('meta[name="dcterms.contributor"]')?.getAttribute('content')).toBe('Wong wai');
    expect(doc.querySelector('body > footer')?.textContent).toBe('資料整理：Wong wai');
    expect(doc.querySelector('li, section')).not.toBeNull();
    expect(doc.querySelector('main footer, li footer, section footer')).toBeNull();
  });
});
