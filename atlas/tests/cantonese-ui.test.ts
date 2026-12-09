// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountPrefecture } from '../src/prefecture-page';
import { PREFECTURES } from '../src/regions';
import { CANTONESE_PARAGRAPHS, bindCantoneseParagraphs } from '../src/cantonese-player';
import { getCantoneseAudioUrl } from '../src/cantonese-audio';

afterEach(() => { document.body.replaceChildren(); vi.unstubAllGlobals(); });

describe('Cantonese controls on canonical editorial pages', () => {
  it.each(PREFECTURES)('$code $zh binds every supported prose paragraph, with no narration in credits, names or disclosures', pref => {
    const Audio = vi.fn(); const fetch = vi.fn(); const speech = { speak: vi.fn(), getVoices: vi.fn(), cancel: vi.fn() };
    vi.stubGlobal('Audio', Audio); vi.stubGlobal('fetch', fetch); vi.stubGlobal('speechSynthesis', speech);
    const root = document.createElement('main'); document.body.append(root);
    mountPrefecture(root, { cameras: [], doors: [] }, pref);
    const paragraphs = Array.from(root.querySelectorAll<HTMLElement>(CANTONESE_PARAGRAPHS));
    expect(paragraphs.length).toBeGreaterThan(0);
    const prose = paragraphs.map(p => p.innerHTML);
    for (const paragraph of paragraphs) {
      expect(getCantoneseAudioUrl(paragraph.textContent!)).toBeTruthy();
      expect(paragraph.children).toHaveLength(0);
      expect(paragraph.classList.contains('cantonese-paragraph')).toBe(true);
      const host = paragraph.nextElementSibling!;
      expect(host.className).toBe('cantonese-player');
      const button = host.querySelector('button')!;
      expect(button.textContent).toBe('粵語朗讀 · 播放');
      expect(button.getAttribute('aria-controls')).toBe(paragraph.id);
      expect(button.getAttribute('aria-pressed')).toBe('false');
    }
    expect(root.querySelectorAll('.cantonese-button')).toHaveLength(paragraphs.length);
    expect(root.querySelector('.lg-item-source .cantonese-button, figcaption .cantonese-button, summary .cantonese-button, .lg-term-reading .cantonese-button, .lg-fact-value .cantonese-button')).toBeNull();
    bindCantoneseParagraphs(root);
    expect(root.querySelectorAll('.cantonese-button')).toHaveLength(paragraphs.length);
    expect(paragraphs.map(p => p.innerHTML)).toEqual(prose);
    if (pref.code === '01') expect(root.querySelectorAll('.lg-area-intro .cantonese-button')).toHaveLength(4);
    expect(root.querySelectorAll('.lg-arrival .cantonese-button')).toHaveLength(1);
    expect(Audio).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
    expect(speech.getVoices).not.toHaveBeenCalled(); expect(speech.speak).not.toHaveBeenCalled(); expect(speech.cancel).not.toHaveBeenCalled();
  });
});
