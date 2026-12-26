// @vitest-environment jsdom
import {readFileSync} from 'node:fs';
import {beforeEach, describe, expect, it, vi} from 'vitest';

vi.mock('../src/home', () => ({
  mountHome: vi.fn(),
  mountHomeShell: vi.fn(() => ({resume: document.createElement('div'), consumeEarlySearch: () => ({submitted: false, typed: false})})),
}));
vi.mock('../src/home-hydrate', () => ({hydrateHome: vi.fn()}));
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
    expect(footer?.querySelector('.edition-name')?.textContent).toBe('日本在望 V1.1');
    expect(footer?.querySelector('.edition-version')?.textContent).toBe('V1.1');
    expect(document.querySelectorAll('.edition-byline')).toHaveLength(1);
    const editionStyles = readFileSync('src/site-edition.css', 'utf8');
    expect(editionStyles).toContain('.edition-foot .edition-version');
    expect(editionStyles).toContain('display: inline-block;');
    expect(editionStyles).toContain('vertical-align: baseline;');
    expect(editionStyles).toContain('font-size: .68em;');
    (footer?.querySelector<HTMLButtonElement>('.sources-trigger'))!.click();
    expect(document.querySelector<HTMLDialogElement>('.guide')?.open).toBe(true);
    expect(document.querySelector<HTMLDetailsElement>('.guide-sources')?.open).toBe(true);
  });
  it('opens the browser print dialog from the guide as the PDF save action', async () => {
    history.replaceState({}, '', '/');
    const print = vi.fn();
    Object.defineProperty(window, 'print', { configurable: true, value: print });
    await import('../src/main');
    document.querySelector<HTMLButtonElement>('.guide-trigger')!.click();
    const pdf = document.querySelector<HTMLButtonElement>('.print-trigger')!;
    expect(pdf.textContent).toBe('儲存 PDF');
    pdf.click();
    expect(print).toHaveBeenCalledTimes(1);
    expect(document.querySelector<HTMLDialogElement>('.guide')?.open).toBe(false);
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
  it('keeps semantic icons on every primary destination while preserving visible labels', async () => {
    history.replaceState({}, '', '/');
    await import('../src/main');
    const nav = document.querySelector('nav[aria-label="主要導覽"]')!;
    const labels = ['地方探索','鏡頭地圖','世界遺產地圖','日本歷史疆界','日本百名山','日本名城','吉祥物目錄','旅日一句通','分享首頁','行前資料','日本公眾假期'];
    for (const label of labels) {
      const item = Array.from(nav.querySelectorAll<HTMLElement>('a,button,summary')).find(node => node.textContent?.includes(label));
      expect(item, label).not.toBeUndefined();
      expect(item?.querySelector('svg')?.getAttribute('aria-hidden'), label).toBe('true');
    }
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
