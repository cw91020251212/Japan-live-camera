// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountPrefectureDirectory, CHAPTERS } from '../src/prefecture-directory';
import { mountPrefecture } from '../src/prefecture-page';
import { PREFECTURES } from '../src/regions';
import { getTermPronunciations } from '../src/pronunciation-terms';
import { createJapaneseReading, getPrefecturePronunciation } from '../src/pronunciation-player';

class RequestedAudio {
  static instances: RequestedAudio[] = [];
  src = '';
  preload = '';
  currentTime = 0;
  onended = null;
  onerror = null;
  play = vi.fn(() => Promise.resolve());
  pause = vi.fn();
  removeAttribute(name: string) { if (name === 'src') this.src = ''; }
  constructor() { RequestedAudio.instances.push(this); }
}
let root: HTMLElement;
let cleanup: (() => void) | undefined;
beforeEach(() => {
  RequestedAudio.instances = [];
  vi.stubGlobal('Audio', RequestedAudio);
  vi.stubEnv('BASE_URL', '/');
  history.replaceState(null, '', '/');
  root = document.createElement('main');
  root.className = 'home-main';
  document.body.append(root);
});
afterEach(() => {
  cleanup?.(); cleanup = undefined;
  window.dispatchEvent(new Event('pagehide'));
  root.remove();
  vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks();
});

describe('county and article pronunciation association', () => {
  it('has one separate speaker per directory link in every chapter, without mount-time media', () => {
    cleanup = mountPrefectureDirectory(root);
    for (let index = 0; index < CHAPTERS.length; index++) {
      const rows = Array.from(root.querySelectorAll<HTMLElement>('.prefecture-list li'));
      for (const row of rows) {
        const link = row.querySelector<HTMLAnchorElement>('a')!;
        const pref = PREFECTURES.find(p => new URL(link.href).pathname === `/places/${p.code}`)!;
        const sample = getPrefecturePronunciation(pref.code)!;
        const player = row.querySelector<HTMLElement>('.pronunciation-player')!;
        expect(sample.ja).toBe(pref.ja);
        expect(player.dataset.pronunciationId).toBe(`pref-${pref.code}`);
        expect(player.closest('a')).toBeNull();
        expect(player.parentElement).toBe(link.parentElement);
        expect(row.querySelectorAll('button')).toHaveLength(1);
        expect(link.querySelector('[lang="ja"]')?.textContent).toBe(pref.ja === pref.zh ? sample.kana : `${sample.ja}・${sample.kana}`);
        expect(link.querySelector('.prefecture-chevron')).not.toBeNull();
        expect(player.nextElementSibling).toBeNull();
      }
      if (index < CHAPTERS.length - 1) root.querySelector<HTMLButtonElement>('[data-chapter-next]')!.click();
    }
    expect(RequestedAudio.instances).toHaveLength(0);
  });

  it('plays the searched county once without navigating, changing context or losing focus, and stops on chapter change', () => {
    history.replaceState(null, '', '/?area=kanto&find=沖繩#regions');
    cleanup = mountPrefectureDirectory(root);
    const link = root.querySelector<HTMLAnchorElement>('.prefecture-list a')!;
    const button = root.querySelector<HTMLButtonElement>('.prefecture-list button')!;
    const before = location.href;
    const href = link.href;
    button.focus(); button.click();
    expect(location.href).toBe(before);
    expect(link.href).toBe(href);
    expect(new URL(href).searchParams.get('area')).toBe('kanto');
    expect(new URL(href).searchParams.get('find')).toBe('沖繩');
    expect(document.activeElement).toBe(button);
    expect(RequestedAudio.instances).toHaveLength(1);
    expect(RequestedAudio.instances[0].src).toBe('/audio/ja/pref-47.mp3');
    expect(RequestedAudio.instances[0].preload).toBe('none');
    root.querySelector<HTMLButtonElement>('[data-chapter-next]')!.click();
    expect(RequestedAudio.instances[0].pause).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(root.querySelector('.prefecture-list a'));
  });

  it('does not repeat identical Japanese orthography or kana', () => {
    expect(createJapaneseReading({ id: 'pref-13', ja: '東京都', kana: 'とうきょうと' }, '東京都').textContent).toBe('とうきょうと');
    expect(createJapaneseReading({ id: 'term-ramen', ja: 'ラーメン', kana: 'ラーメン' }, '拉麵').textContent).toBe('ラーメン');
  });

  it.each(PREFECTURES)('$code $zh has its actual headline speaker and only exact county:title article samples before photos', pref => {
    history.replaceState(null, '', `/places/${pref.code}?area=kanto`);
    mountPrefecture(root, { cameras: [], doors: [] }, pref);
    const header = root.querySelector('.pf-title-row')!;
    expect(header.querySelector('h1')?.textContent).toBe(pref.zh);
    const county = header.querySelector<HTMLElement>('.pronunciation-player')!;
    expect(county.dataset.pronunciationId).toBe(`pref-${pref.code}`);
    expect(county.previousElementSibling?.id).toBe('pf-title');
    expect(county.closest('h1,a')).toBeNull();
    expect(root.querySelectorAll('.pf-hero [data-pronunciation-id^="pref-"]')).toHaveLength(1);
    expect(root.querySelectorAll('.lg-category:not([open])')).toHaveLength(0);
    for (const article of Array.from(root.querySelectorAll<HTMLElement>('.lg-item, .pf-sight'))) {
      const title = article.getAttribute('aria-label')!;
      const samples = getTermPronunciations(pref.code, title);
      const lines = Array.from(article.querySelectorAll<HTMLElement>('.lg-term-reading'));
      expect(lines).toHaveLength(samples.length);
      expect(article.querySelector('h3 .pronunciation-player')).toBeNull();
      if (lines.length) expect(lines[0].previousElementSibling?.tagName).toBe('H3');
      samples.forEach((sample, index) => {
        const line = lines[index];
        expect(line.querySelector<HTMLElement>('.pronunciation-player')!.dataset.pronunciationId).toBe(sample.id);
        expect(line.querySelectorAll('button')).toHaveLength(1);
        expect(line.querySelector('button')!.closest('a')).toBeNull();
        expect(line.querySelector('[lang="ja"]')?.textContent).toBe(sample.ja === title || sample.ja === sample.kana ? sample.kana : `${sample.ja}・${sample.kana}`);
        for (const photo of Array.from(article.querySelectorAll('figure'))) {
          expect(line.compareDocumentPosition(photo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        }
      });
    }
    expect(RequestedAudio.instances).toHaveLength(0);
  });
});
