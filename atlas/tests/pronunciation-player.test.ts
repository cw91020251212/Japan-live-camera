// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { Prefecture } from '../src/regions';
import type { LocalGuide } from '../src/local-guide-data';
import type { TermPronunciation } from '../src/pronunciation-terms';

const terms = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../src/pronunciation-terms', () => ({ getTermPronunciations: (code: string, title: string) => {
  const result = terms.get(code, title);
  return Array.isArray(result) ? result : result ? [result] : [];
} }));
import { createPronunciationPlayer, pronunciationAudioUrl } from '../src/pronunciation-player';
import { renderLocalGuide } from '../src/local-guide';

class MockAudio {
  static instances: MockAudio[] = [];
  src = '';
  preload = '';
  currentTime = 0;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  resolve!: () => void;
  reject!: (error: unknown) => void;
  promise = new Promise<void>((resolve, reject) => { this.resolve = resolve; this.reject = reject; });
  play = vi.fn(() => this.promise);
  pause = vi.fn();
  removeAttribute = vi.fn((name: string) => { if (name === 'src') this.src = ''; });
  constructor() { MockAudio.instances.push(this); }
}
let root: HTMLElement;
const sample = { id: 'pref-13', ja: '東京都', kana: 'とうきょうと' };
function control(id = sample.id): HTMLElement {
  const host = createPronunciationPlayer({ ...sample, id })!;
  root.append(host);
  return host;
}
function button(host: HTMLElement): HTMLButtonElement { return host.querySelector('button')!; }
function feedback(host: HTMLElement): string { return host.querySelector('.pronunciation-feedback')!.textContent!; }
async function flush() { await Promise.resolve(); await Promise.resolve(); }

beforeEach(() => {
  MockAudio.instances = [];
  vi.stubGlobal('Audio', MockAudio);
  vi.stubEnv('BASE_URL', '/machi-atlas/');
  terms.get.mockReset();
  root = document.createElement('main');
  document.body.append(root);
});
afterEach(() => {
  window.dispatchEvent(new Event('pagehide'));
  root.remove();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('bundled Japanese pronunciation player', () => {
  it('mounts without Audio creation, preload, fetch, speech or microphone requests', () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    const speech = { speak: vi.fn() }; vi.stubGlobal('speechSynthesis', speech);
    const host = control();
    expect(MockAudio.instances).toHaveLength(0);
    expect(fetch).not.toHaveBeenCalled();
    expect(speech.speak).not.toHaveBeenCalled();
    expect(host.querySelector('audio')).toBeNull();
    expect(button(host).type).toBe('button');
    expect(button(host).getAttribute('aria-label')).toBe('播放東京都（とうきょうと）的日文讀音');
    expect(button(host).getAttribute('aria-pressed')).toBe('false');
    expect(host.lang).toBe('zh-Hant');
    expect(button(host).querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelector('.pronunciation-feedback')?.getAttribute('aria-live')).toBe('polite');
    expect(button(host).getAttribute('aria-describedby')).toBe(host.querySelector('.pronunciation-feedback')?.id);
  });

  it('allowlists all 47 prefectures and safe term IDs, rejecting traversal and remote input', () => {
    for (let code = 1; code <= 47; code++) {
      const id = `pref-${String(code).padStart(2, '0')}`;
      expect(pronunciationAudioUrl(id)).toBe(`/machi-atlas/audio/ja/${id}.mp3`);
    }
    expect(pronunciationAudioUrl('term-awa-odori')).toBe('/machi-atlas/audio/ja/term-awa-odori.mp3');
    for (const id of ['pref-00', 'pref-48', 'pref-1', 'pref-001', 'pref-13\n', 'term-', 'term-東京', 'term-../x', 'term-foo.mp3', 'term-A', 'https://evil.test/a', '//evil.test/a', 'term-a?q=1', 'term-a#hash', 'term-a%2fb']) {
      expect(pronunciationAudioUrl(id)).toBeNull();
      expect(createPronunciationPlayer({ ...sample, id })).toBeNull();
    }
    expect(createPronunciationPlayer({ ...sample, kana: ' ' })).toBeNull();
  });

  it('concatenates BASE_URL without extra slashes and refuses cross-origin bases', () => {
    for (const base of ['/', '/machi-atlas/', '/Japan-live-camera/atlas/', './']) {
      vi.stubEnv('BASE_URL', base);
      const path = pronunciationAudioUrl(sample.id)!;
      expect(path).toBe(`${base}audio/ja/pref-13.mp3`);
      expect(new URL(path, document.baseURI).origin).toBe(window.location.origin);
    }
    for (const base of ['https://evil.test/', '//evil.test/', '/missing-trailing-slash', 'data:text/html,']) {
      vi.stubEnv('BASE_URL', base);
      expect(pronunciationAudioUrl(sample.id)).toBeNull();
    }
  });

  it('starts only on direct click with no preload and displays a stop control', () => {
    const host = control(); button(host).focus(); button(host).click();
    const audio = MockAudio.instances[0];
    expect(audio.src).toBe('/machi-atlas/audio/ja/pref-13.mp3');
    expect(audio.preload).toBe('none');
    expect(audio.play).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(button(host));
    expect(button(host).getAttribute('aria-pressed')).toBe('true');
    expect(button(host).getAttribute('aria-label')).toContain('停止');
    expect(button(host).textContent).toContain('停止');
    expect(feedback(host)).toBe('');
    button(host).click();
    expect(audio.pause).toHaveBeenCalledOnce();
    expect(audio.currentTime).toBe(0);
    expect(audio.src).toBe('');
    expect(button(host).getAttribute('aria-pressed')).toBe('false');
    expect(button(host).textContent).toContain('重播');
    expect(feedback(host)).toBe('');
  });

  it('prevents overlap and ignores stale callbacks/rejections from a superseded request', async () => {
    const first = control(); const second = control('term-awa-odori');
    button(first).click();
    const old = MockAudio.instances[0];
    const ended = old.onended!; const errored = old.onerror!;
    button(second).click();
    const current = MockAudio.instances[1];
    expect(old.pause).toHaveBeenCalledOnce();
    expect(old.onended).toBeNull(); expect(old.onerror).toBeNull();
    expect(current.play).toHaveBeenCalledOnce();
    ended(); errored(); old.reject(new Error('stale')); await flush();
    expect(button(first).getAttribute('aria-pressed')).toBe('false');
    expect(feedback(first)).toBe('');
    expect(feedback(second)).toBe('');
    expect(button(second).getAttribute('aria-pressed')).toBe('true');
    expect(current.pause).not.toHaveBeenCalled();
  });

  it('can repeat after ending and protects the same button from its old pending request', async () => {
    const host = control(); button(host).click();
    const first = MockAudio.instances[0]; const ended = first.onended!;
    first.onended!();
    expect(button(host).getAttribute('aria-pressed')).toBe('false');
    expect(button(host).textContent).toContain('重播');
    expect(feedback(host)).toBe('');
    expect(first.pause).toHaveBeenCalledOnce();
    button(host).click();
    const second = MockAudio.instances[1];
    expect(second.currentTime).toBe(0);
    first.reject(new Error('late')); ended(); await flush();
    expect(button(host).getAttribute('aria-pressed')).toBe('true');
    expect(feedback(host)).toBe('');
    second.onended!();
    expect(feedback(host)).toBe('');
    button(host).click();
    expect(MockAudio.instances).toHaveLength(3);
  });

  it('shows readable Chinese feedback after media errors, denied play and synchronous exceptions', async () => {
    const host = control(); button(host).click();
    MockAudio.instances[0].onerror!();
    expect(feedback(host)).toContain('語音暫時無法播放');
    expect(button(host).textContent).toContain('重播');
    button(host).click();
    MockAudio.instances[1].reject(new DOMException('denied', 'NotAllowedError')); await flush();
    expect(feedback(host)).toContain('瀏覽器暫時阻擋');
    expect(button(host).getAttribute('aria-pressed')).toBe('false');
    vi.stubGlobal('Audio', class extends MockAudio { constructor() { super(); this.play.mockImplementation(() => { throw new Error('sync'); }); } });
    button(host).click();
    expect(feedback(host)).toContain('語音暫時無法播放');
  });

  it('stops on pagehide and removal, detaches stale events and allows a later clean session', async () => {
    const host = control(); button(host).click(); const first = MockAudio.instances[0];
    window.dispatchEvent(new Event('pagehide'));
    expect(first.pause).toHaveBeenCalledOnce();
    expect(first.onended).toBeNull(); expect(first.onerror).toBeNull();
    button(host).click(); const second = MockAudio.instances[1];
    host.remove(); await flush();
    expect(second.pause).toHaveBeenCalledOnce();
    expect(second.src).toBe('');
    second.resolve(); await flush();
    button(host).click();
    expect(MockAudio.instances).toHaveLength(2);
    const next = control('pref-47'); button(next).click();
    expect(MockAudio.instances[2].play).toHaveBeenCalledOnce();
  });

  it('keeps the SVG small, the touch target >=44px and visible keyboard focus', () => {
    const css = readFileSync(`${process.cwd()}/src/pronunciation-player.css`, 'utf8');
    expect(css).toContain('min-width: 44px');
    expect(css).toContain('min-height: 44px');
    expect(css).toContain('.pronunciation-button:focus-visible');
    expect(css).toContain('outline: 3px solid');
    expect(button(control()).querySelector('svg')?.getAttribute('width')).toBe('18');
  });
});

const pref: Prefecture = { code: '13', ja: '東京都', zh: '東京都', regionId: 'kanto' };
const guide = (): LocalGuide => ({
  code: '13', reading: 'とうきょうと', capital: '新宿區',
  population: { persons: 14000000, asOf: '2025-10-01', sourceLabel: '統計', url: 'https://example.jp/population' },
  area: { squareKilometers: 2199.94, asOf: '2026-07-01', sourceLabel: '國土地理院面積調', url: 'https://www.gsi.go.jp/KOKUJYOHO/MENCHO/backnumber/GSI-menseki20260701.pdf', isReferenceValue: true },
  access: { text: '交通說明', sourceLabel: '交通', url: 'https://example.jp/access' },
  items: ['地方中文一', '地方中文二', '地方中文三', '地方中文四'].map(title => ({ category: 'food', title, text: `${title}介紹`, sourceLabel: '官方來源', url: 'https://example.jp/item' })),
});

describe('local guide pronunciation hooks', () => {
  it('renders one county speaker in facts, no header speaker and no mount-time requests', () => {
    root.append(renderLocalGuide(pref, guide())!);
    expect(root.querySelectorAll('[data-pronunciation-id="pref-13"]')).toHaveLength(1);
    expect(root.querySelector('.lg-facts .pronunciation-button')).not.toBeNull();
    expect(root.querySelector('h2 .pronunciation-button, h3 .pronunciation-button')).toBeNull();
    expect(root.querySelector<HTMLElement>('.lg-pref-japanese')?.lang).toBe('ja');
    const credits = root.querySelectorAll<HTMLAnchorElement>('a[href="/machi-atlas/audio/ja/credits.html"]');
    expect(credits).toHaveLength(1);
    expect(credits[0].textContent).toBe('語音出處');
    expect(credits[0].lang).toBe('zh-Hant');
    const disclosure = root.querySelector('.lg-facts .lg-pronunciation-disclosure');
    expect(disclosure?.textContent).toBe('日語合成語音');
    expect(disclosure?.tagName).toBe('SMALL');
    expect(disclosure?.closest('a')).toBeNull();
    expect(MockAudio.instances).toHaveLength(0);
  });

  it('uses the actual nested Pages base for both credits and requested audio', () => {
    vi.stubEnv('BASE_URL', '/Japan-live-camera/atlas/');
    root.append(renderLocalGuide(pref, guide())!);
    const credits = root.querySelector<HTMLAnchorElement>('.lg-facts a[href$="credits.html"]')!;
    expect(credits.getAttribute('href')).toBe('/Japan-live-camera/atlas/audio/ja/credits.html');
    expect(credits.textContent).toBe('語音出處');
    button(root.querySelector<HTMLElement>('.lg-facts .pronunciation-player')!).click();
    expect(MockAudio.instances[0].src).toBe('/Japan-live-camera/atlas/audio/ja/pref-13.mp3');
  });

  it('clarifies monjayaki as the dish without changing the street title or Japanese reading', () => {
    const mappings: TermPronunciation[] = JSON.parse(readFileSync(`${process.cwd()}/data/pronunciation-terms.json`, 'utf8'));
    const mapping = mappings.find(term => term.id === 'term-monjayaki')!;
    expect(mapping.zhGloss).toBe('菜式：文字燒');
    terms.get.mockImplementation((code, title) => code === mapping.code && title === mapping.title ? mapping : undefined);
    const snapshot = guide(); snapshot.items[0].title = mapping.title;
    root.append(renderLocalGuide(pref, snapshot)!);
    const item = root.querySelector('.lg-item')!;
    expect(item.querySelector('h3')?.textContent).toBe('月島文字燒街');
    expect(item.querySelector('.lg-term-japanese')?.textContent).toBe('もんじゃ焼き・もんじゃやき');
    expect(item.querySelector('.lg-term-gloss')?.textContent).toBe('菜式：文字燒');
    expect(item.querySelector('.lg-term-gloss')?.closest('.lg-term-reading')?.getAttribute('lang')).toBe('zh-Hant');
    expect(item.querySelector('.lg-term-gloss')?.closest('[lang="ja"]')).toBeNull();
  });

  it('passes county code for visible and collapsed items and displays only mapped Japanese readings', () => {
    terms.get.mockImplementation((code, title) => code === '13' && ['地方中文一', '地方中文四'].includes(title)
      ? { id: 'term-edo', ja: '江戸', kana: 'えど' } : undefined);
    root.append(renderLocalGuide(pref, guide())!);
    for (const title of ['地方中文一', '地方中文二', '地方中文三', '地方中文四']) expect(terms.get).toHaveBeenCalledWith('13', title);
    expect(root.querySelectorAll('.lg-term-reading')).toHaveLength(2);
    expect(root.querySelectorAll('[data-pronunciation-id="term-edo"]')).toHaveLength(2);
    expect(root.querySelector('details .pronunciation-button')).not.toBeNull();
    const item = root.querySelector('.lg-item')!;
    expect(item.querySelector('h3')?.textContent).toBe('地方中文一');
    expect(item.querySelector('p')?.textContent).toBe('地方中文一介紹');
    expect(item.querySelector('.lg-term-reading')?.previousElementSibling?.className).toBe('lg-item-title');
    expect(item.querySelector('.lg-term-reading')?.nextElementSibling?.className).toBe('lg-item-text');
    expect(item.querySelector<HTMLElement>('.lg-term-japanese')?.lang).toBe('ja');
    expect(item.querySelector('.lg-term-japanese')?.textContent).toBe('江戸・えど');
    expect(item.querySelector('h3')?.getAttribute('lang')).toBeNull();
    expect(item.querySelector('.lg-term-gloss')).toBeNull();
    expect(item.querySelector('a')?.getAttribute('href')).toBe('https://example.jp/item');
    expect(MockAudio.instances).toHaveLength(0);
    button(item.querySelector<HTMLElement>('.pronunciation-player')!).click();
    expect(MockAudio.instances[0].src).toBe('/machi-atlas/audio/ja/term-edo.mp3');
  });

  it('renders multiple exact article samples outside the unchanged heading and starts only the selected sample', () => {
    terms.get.mockImplementation((code, title) => code === '13' && title === '地方中文一' ? [
      { id: 'term-ramen', ja: 'ラーメン', kana: 'らーめん' },
      { id: 'term-tokyo-ramen', ja: '東京ラーメン', kana: 'とうきょうらーめん' },
    ] : []);
    root.append(renderLocalGuide(pref, guide())!);
    const item = root.querySelector<HTMLElement>('.lg-item')!;
    const lines = Array.from(item.querySelectorAll<HTMLElement>('.lg-term-reading'));
    expect(lines).toHaveLength(2);
    expect(item.querySelector('h3')?.textContent).toBe('地方中文一');
    expect(item.querySelector('h3 .pronunciation-button')).toBeNull();
    expect(lines.map(line => line.querySelector<HTMLElement>('.pronunciation-player')!.dataset.pronunciationId)).toEqual(['term-ramen', 'term-tokyo-ramen']);
    expect(lines[0].previousElementSibling?.tagName).toBe('H3');
    expect(lines[1].nextElementSibling?.className).toBe('lg-item-text');
    expect(MockAudio.instances).toHaveLength(0);
    button(lines[1]).click();
    expect(MockAudio.instances).toHaveLength(1);
    expect(MockAudio.instances[0].src).toBe('/machi-atlas/audio/ja/term-tokyo-ramen.mp3');
    expect(MockAudio.instances[0].play).toHaveBeenCalledOnce();
    button(lines[0]).click();
    expect(MockAudio.instances[0].pause).toHaveBeenCalledOnce();
    expect(MockAudio.instances[1].src).toBe('/machi-atlas/audio/ja/term-ramen.mp3');
  });

  it('stops only audio inside the section being collapsed, not facts or another section', () => {
    terms.get.mockReturnValue({ id: 'term-edo', ja: '江戸', kana: 'えど' });
    const snapshot = guide();
    snapshot.items.push({ ...snapshot.items[3], title: '地方中文五', category: 'craft' });
    root.append(renderLocalGuide(pref, snapshot)!);
    const [first, second] = Array.from(root.querySelectorAll<HTMLDetailsElement>('details'));
    const toggle = (details: HTMLDetailsElement, open: boolean) => {
      details.open = open; details.dispatchEvent(new Event('toggle'));
    };
    toggle(first, true);
    const inside = first.querySelector<HTMLElement>('.pronunciation-player')!;
    button(inside).click();
    const audio = MockAudio.instances[0];
    toggle(first, true);
    expect(audio.pause).not.toHaveBeenCalled();
    toggle(first, false);
    expect(audio.pause).toHaveBeenCalledOnce();
    expect(audio.src).toBe('');
    expect(audio.onended).toBeNull(); expect(audio.onerror).toBeNull();
    expect(button(inside).getAttribute('aria-pressed')).toBe('false');
    expect(feedback(inside)).toBe('');
    const facts = root.querySelector<HTMLElement>('.lg-facts .pronunciation-player')!;
    button(facts).click();
    toggle(first, true); toggle(first, false);
    expect(MockAudio.instances[1].pause).not.toHaveBeenCalled();
    expect(button(facts).getAttribute('aria-pressed')).toBe('true');
    expect(feedback(facts)).toBe('');
    toggle(second, true);
    const elsewhere = second.querySelector<HTMLElement>('.pronunciation-player')!;
    button(elsewhere).click();
    toggle(first, true); toggle(first, false);
    expect(MockAudio.instances[2].pause).not.toHaveBeenCalled();
    expect(button(elsewhere).getAttribute('aria-pressed')).toBe('true');
    expect(feedback(elsewhere)).toBe('');
  });

  it('omits invalid term IDs or empty Japanese readings rather than treating Chinese as Japanese', () => {
    for (const mapping of [{ id: 'pref-13', ja: '江戸', kana: 'えど' }, { id: 'term-../bad', ja: '江戸', kana: 'えど' }, { id: 'term-edo', ja: '', kana: 'えど' }]) {
      terms.get.mockReturnValue(mapping); root.replaceChildren(renderLocalGuide(pref, guide())!);
      expect(root.querySelector('.lg-term-reading')).toBeNull();
      expect(root.querySelectorAll('.pronunciation-button')).toHaveLength(1);
    }
  });
});
