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
