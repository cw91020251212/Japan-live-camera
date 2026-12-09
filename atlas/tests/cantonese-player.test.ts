// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
const recordings = vi.hoisted(() => new Map<string, string>());
vi.mock('../src/cantonese-audio', () => ({ getCantoneseAudioUrl: (text: string) => recordings.get(text) }));
import { bindCantoneseParagraphs, CANTONESE_PARAGRAPHS, getCantoneseVoice, stopCantoneseWithin } from '../src/cantonese-player';
import { createPronunciationPlayer } from '../src/pronunciation-player';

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
class MockUtterance {
  voice: SpeechSynthesisVoice | null = null;
  lang = '';
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}
function voice(lang: string, name = 'Device voice', localService = true): SpeechSynthesisVoice {
  return { lang, name, localService, default: false, voiceURI: name };
}
const speech = { cancel: vi.fn(), speak: vi.fn(), getVoices: vi.fn(), speaking: false, pending: false };
const fetch = vi.fn();
function prose(text = '這段地方介紹。', className = 'lg-item-text', parent = root): HTMLParagraphElement {
  recordings.set(text, `/audio/yue/${recordings.size + 1}.mp3`);
  const p = document.createElement('p'); p.className = className; p.textContent = text;
  parent.append(p); bindCantoneseParagraphs(root);
  return p;
}
function button(p: HTMLElement): HTMLButtonElement { return p.nextElementSibling!.querySelector('button')!; }
function feedback(p: HTMLElement): string { return p.nextElementSibling!.querySelector('.cantonese-feedback')!.textContent!; }
async function flush() { await Promise.resolve(); await Promise.resolve(); }
beforeEach(() => {
  recordings.clear(); MockAudio.instances = [];
  vi.stubGlobal('Audio', MockAudio); vi.stubGlobal('speechSynthesis', speech); vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);
  vi.stubEnv('BASE_URL', '/atlas/');
  vi.resetAllMocks(); speech.getVoices.mockReturnValue([]); speech.speaking = false; speech.pending = false;
  root = document.createElement('article'); root.className = 'pf-page'; document.body.append(root);
  window.getSelection()?.removeAllRanges();
});
afterEach(() => {
  window.dispatchEvent(new Event('pagehide')); root.remove();
  window.getSelection()?.removeAllRanges(); vi.unstubAllGlobals(); vi.unstubAllEnvs();
});

describe('Cantonese editorial paragraph playback', () => {
  it('adds a labelled sibling button without changing prose, ID, or requesting media', () => {
    const p = document.createElement('p'); p.className = 'pf-intro'; p.id = 'travel-intro';
    p.innerHTML = '原有<strong>地方</strong>介紹。'; const original = p.innerHTML;
    recordings.set(p.textContent!, '/atlas/audio/yue/intro.mp3'); root.append(p);
    bindCantoneseParagraphs(root); bindCantoneseParagraphs(root);
    expect(p.innerHTML).toBe(original); expect(p.id).toBe('travel-intro');
    expect(p.tagName).toBe('P'); expect(p.hasAttribute('role')).toBe(false);
    expect(root.querySelectorAll('.cantonese-button')).toHaveLength(1);
    expect(button(p).type).toBe('button'); expect(button(p).textContent).toBe('粵語朗讀 · 播放');
    expect(button(p).getAttribute('aria-pressed')).toBe('false');
    expect(button(p).getAttribute('aria-controls')).toBe(p.id);
    expect(button(p).getAttribute('aria-describedby')).toBe(p.nextElementSibling!.querySelector('.cantonese-feedback')!.id);
    expect(MockAudio.instances).toHaveLength(0); expect(fetch).not.toHaveBeenCalled();
    expect(speech.speak).not.toHaveBeenCalled(); expect(speech.cancel).not.toHaveBeenCalled();
  });

  it('truly taps paragraph text, toggles stop, and exposes active visual and aria state', () => {
    const p = prose(); p.click();
    const audio = MockAudio.instances[0];
    expect(audio.preload).toBe('none'); expect(audio.play).toHaveBeenCalledOnce();
    expect(p.dataset.cantoneseState).toBe('playing'); expect(button(p).getAttribute('aria-pressed')).toBe('true');
    expect(button(p).textContent).toBe('粵語朗讀 · 停止');
    p.click(); expect(audio.pause).toHaveBeenCalledOnce(); expect(audio.src).toBe('');
    expect(p.dataset.cantoneseState).toBe('idle'); expect(button(p).getAttribute('aria-pressed')).toBe('false');
    expect(feedback(p)).toContain('已停止');
  });

  it('provides native keyboard button semantics and preserves focus when activated', () => {
    const p = prose(); button(p).focus(); button(p).click();
    expect(document.activeElement).toBe(button(p)); expect(MockAudio.instances[0].play).toHaveBeenCalledOnce();
    button(p).click(); expect(MockAudio.instances[0].pause).toHaveBeenCalledOnce();
  });

  it('switches paragraphs and ignores stale ended/error/rejected requests', async () => {
    const first = prose(); const second = prose('另一段介紹。'); first.click();
    const old = MockAudio.instances[0]; const ended = old.onended!; const errored = old.onerror!;
    second.click(); const current = MockAudio.instances[1];
    expect(old.pause).toHaveBeenCalledOnce(); expect(old.onended).toBeNull(); expect(old.onerror).toBeNull();
    old.reject(new Error('stale')); ended(); errored(); await flush();
    expect(current.pause).not.toHaveBeenCalled(); expect(second.dataset.cantoneseState).toBe('playing');
    expect(feedback(first)).toContain('已停止');
  });

  it('replays after completion and a stale same-paragraph rejection cannot stop the new session', async () => {
    const p = prose(); p.click(); const old = MockAudio.instances[0]; old.onended!();
    expect(feedback(p)).toContain('播放完畢'); p.click();
    old.reject(new Error('late')); await flush();
    expect(MockAudio.instances[1].pause).not.toHaveBeenCalled(); expect(p.dataset.cantoneseState).toBe('playing');
  });

  it('interlocks Japanese and Cantonese in both directions without global speech cancellation', async () => {
    const p = prose(); const ja = createPronunciationPlayer({ id: 'pref-13', ja: '東京都', kana: 'とうきょうと' })!;
    root.append(ja); const jaButton = ja.querySelector('button')!;
    p.click(); const yue = MockAudio.instances[0]; const stale = yue.onended!;
    jaButton.click(); expect(yue.pause).toHaveBeenCalledOnce();
    expect(button(p).getAttribute('aria-pressed')).toBe('false');
    const japanese = MockAudio.instances[1]; p.click();
    expect(japanese.pause).toHaveBeenCalledOnce(); expect(jaButton.getAttribute('aria-pressed')).toBe('false');
    stale(); yue.reject(new Error('late')); await flush();
    expect(MockAudio.instances[2].pause).not.toHaveBeenCalled();
    expect(speech.cancel).not.toHaveBeenCalled(); expect(speech.speak).not.toHaveBeenCalled();
  });

  it('does not narrate controls, credits, titles, Japanese names or unsupported prose', () => {
    root.innerHTML = '<h3 class="lg-item-text">標題</h3><p class="lg-item-source">來源</p><p class="lg-more-hint">展開說明</p><p class="lg-item-text">更新後文字</p><dd class="lg-fact-value">日文讀音</dd>';
    for (const el of Array.from(root.children)) recordings.set(el.textContent!, '/audio/yue/test.mp3');
    recordings.delete('更新後文字'); bindCantoneseParagraphs(root);
    expect(root.querySelector('.cantonese-button')).toBeNull();
    expect(CANTONESE_PARAGRAPHS).toContain('p.lg-arrival-text');
  });

  it.each(['pf-intro', 'pf-sight-description', 'lg-item-text', 'lg-item-detail', 'lg-arrival-text'])('binds actual %s paragraph markup', className => {
    const p = prose('內容', className); expect(button(p).getAttribute('aria-controls')).toBe(p.id);
    p.click(); expect(MockAudio.instances[0].play).toHaveBeenCalledOnce();
  });

  it('refuses a changed paragraph instead of playing an old matching recording', async () => {
    const p = prose(); p.textContent = '改過的文章。'; p.click();
    expect(MockAudio.instances).toHaveLength(0); expect(feedback(p)).toContain('文章已更新');
    p.textContent = '這段地方介紹。'; p.click();
    p.firstChild!.textContent = '再更新。'; await flush();
    expect(MockAudio.instances[0].pause).toHaveBeenCalledOnce(); expect(p.dataset.cantoneseState).toBe('idle');
    p.click(); expect(MockAudio.instances).toHaveLength(1);
  });

  it.each(['https://evil.test/yue.mp3', '//evil.test/yue.mp3', 'https://user:password@localhost:3000/yue.mp3', '/audio/yue/a.mp3?x=1', '/audio/yue/a.mp3#x', 'data:audio/mp3;base64,a', '/audio/yue/a.wav', '/audio\\yue/a.mp3'])('rejects unsafe or non-MP3 fallback %s', path => {
    recordings.set('內容', path); root.innerHTML = '<p class="lg-item-text">內容</p>';
    bindCantoneseParagraphs(root); expect(root.querySelector('.cantonese-button')).toBeNull();
    expect(MockAudio.instances).toHaveLength(0);
  });

  it('preserves link clicks, context menus, modifier clicks, selection, and drag gestures', () => {
    const p = prose(); p.innerHTML = '這段<strong>地方</strong>介紹。';
    const link = document.createElement('a'); link.href = '#example'; link.textContent = '來源'; p.append(link);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true }); link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false); expect(MockAudio.instances).toHaveLength(0);
    p.lastChild!.remove();
    p.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 2 }));
    p.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    const range = document.createRange(); range.selectNodeContents(p); window.getSelection()!.addRange(range); p.click();
    expect(window.getSelection()!.toString()).toBe('這段地方介紹。');
    window.getSelection()!.removeAllRanges();
    p.dispatchEvent(new MouseEvent('pointerdown', { clientX: 1, clientY: 1 }));
    p.dispatchEvent(new MouseEvent('pointermove', { clientX: 1, clientY: 30 })); p.click();
    expect(MockAudio.instances).toHaveLength(0);
    p.dispatchEvent(new MouseEvent('pointerdown', { clientX: 1, clientY: 1 }));
    p.querySelector('strong')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(MockAudio.instances[0].play).toHaveBeenCalledOnce();
  });

  it('stops only a collapsed section owning playback and refuses closed section activation', async () => {
    const first = document.createElement('details'); const second = document.createElement('details');
    first.open = true; second.open = true; root.append(first, second);
    const p = prose('第一段。', 'lg-item-text', first); const elsewhere = prose('第二段。', 'lg-item-text', second);
    p.click(); stopCantoneseWithin(second); expect(MockAudio.instances[0].pause).not.toHaveBeenCalled();
    first.open = false; first.dispatchEvent(new Event('toggle')); await flush();
    expect(MockAudio.instances[0].pause).toHaveBeenCalledOnce(); button(p).click();
    expect(MockAudio.instances).toHaveLength(1); elsewhere.click();
    stopCantoneseWithin(first); expect(MockAudio.instances[1].pause).not.toHaveBeenCalled();
  });

  it.each(['pagehide', 'popstate'])('cleans media on %s with no effect on subsequent playback', eventName => {
    const p = prose(); p.click(); const old = MockAudio.instances[0];
    window.dispatchEvent(new Event(eventName)); expect(old.pause).toHaveBeenCalledOnce(); expect(old.src).toBe('');
    expect(old.onended).toBeNull(); expect(old.onerror).toBeNull(); p.click();
    expect(MockAudio.instances[1].play).toHaveBeenCalledOnce();
  });

  it('stops on paragraph removal, hidden ancestors, or a same-tab navigation link', async () => {
    const p = prose(); p.click(); p.remove(); await flush(); expect(MockAudio.instances[0].pause).toHaveBeenCalledOnce();
    const q = prose('新段落。'); q.click(); root.hidden = true; await flush();
    expect(MockAudio.instances[1].pause).toHaveBeenCalledOnce(); root.hidden = false; q.click();
    const link = document.createElement('a'); link.href = '#somewhere'; root.append(link);
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(MockAudio.instances[2].pause).toHaveBeenCalledOnce();
  });

  it('provides retry feedback for failures and ignores failures after switching', async () => {
    const p = prose(); p.click(); MockAudio.instances[0].onerror!(); expect(feedback(p)).toContain('暫時無法播放');
    p.click(); MockAudio.instances[1].reject(new DOMException('denied', 'NotAllowedError')); await flush();
    expect(feedback(p)).toContain('瀏覽器暫時阻擋'); expect(button(p).getAttribute('aria-pressed')).toBe('false');
    vi.stubGlobal('Audio', class extends MockAudio { constructor() { super(); this.play.mockImplementation(() => { throw new Error('sync'); }); } });
    p.click(); expect(feedback(p)).toContain('暫時無法播放');
  });

  it('accepts explicit on-device yue and known HK Cantonese voices, never generic zh-HK or Mandarin', () => {
    for (const accepted of [voice('yue'), voice('yue-HK'), voice('zh-HK', 'Cantonese Hong Kong'), voice('zh-HK', 'Sin-Ji'), voice('zh-HK', '粵語')]) {
      expect(getCantoneseVoice([accepted])).toBe(accepted);
    }
    for (const rejected of [voice('zh-CN', 'Mandarin'), voice('zh-TW'), voice('zh-HK'), voice('zh-HK', 'Mandarin Hong Kong'), voice('yue-HK', 'Mandarin'), voice('zh-HK', '普通話'), voice('yue-HK', 'Remote Cantonese', false)]) {
      expect(getCantoneseVoice([rejected])).toBeUndefined();
    }
    expect(getCantoneseVoice([])).toBeUndefined();
  });

  it('uses an explicit native Cantonese voice only after tapping and cancels only its own speech', () => {
    const cantonese = voice('yue-HK'); speech.getVoices.mockReturnValue([voice('zh-CN', 'Mandarin'), cantonese]);
    const p = prose(); expect(speech.getVoices).not.toHaveBeenCalled();
    p.click(); expect(MockAudio.instances).toHaveLength(0); expect(speech.speak).toHaveBeenCalledOnce();
    const utterance = speech.speak.mock.calls[0][0] as MockUtterance;
    expect(utterance.text).toBe(p.textContent); expect(utterance.voice).toBe(cantonese); expect(utterance.lang).toBe('yue-HK');
    p.click(); expect(speech.cancel).toHaveBeenCalledOnce(); expect(utterance.onend).toBeNull();
    window.dispatchEvent(new Event('pagehide')); expect(speech.cancel).toHaveBeenCalledOnce();
  });

  it('finishes native playback without cancelling another app and replays cleanly', () => {
    speech.getVoices.mockReturnValue([voice('zh-HK', 'Sin-Ji')]); const p = prose(); p.click();
    const utterance = speech.speak.mock.calls[0][0] as MockUtterance; utterance.onend!();
    expect(feedback(p)).toContain('播放完畢'); expect(speech.cancel).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('pagehide')); expect(speech.cancel).not.toHaveBeenCalled();
    p.click(); expect(speech.speak).toHaveBeenCalledTimes(2);
  });

  it.each(['missing', 'empty', 'mandarin', 'busy', 'pending', 'remote'])('uses the bundled MP3 for %s native voices and never cancels unowned speech', situation => {
    if (situation === 'missing') vi.stubGlobal('speechSynthesis', undefined);
    if (situation === 'mandarin') speech.getVoices.mockReturnValue([voice('zh-HK', 'Mandarin')]);
    if (situation === 'remote') speech.getVoices.mockReturnValue([voice('yue-HK', 'Remote Cantonese', false)]);
    if (situation === 'busy' || situation === 'pending') {
      speech.getVoices.mockReturnValue([voice('yue-HK')]); speech.speaking = situation === 'busy'; speech.pending = situation === 'pending';
    }
    const p = prose(); p.click(); expect(MockAudio.instances[0].play).toHaveBeenCalledOnce();
    expect(speech.speak).not.toHaveBeenCalled(); p.click(); expect(speech.cancel).not.toHaveBeenCalled();
  });

  it('falls back after native error and ignores native callbacks after fallback or switching', () => {
    speech.getVoices.mockReturnValue([voice('yue-HK')]); const p = prose(); p.click();
    const utterance = speech.speak.mock.calls[0][0] as MockUtterance;
    const ended = utterance.onend!; const errored = utterance.onerror!; errored();
    expect(MockAudio.instances[0].play).toHaveBeenCalledOnce(); ended(); errored();
    expect(MockAudio.instances).toHaveLength(1); expect(p.dataset.cantoneseState).toBe('playing');
    const ja = createPronunciationPlayer({ id: 'pref-01', ja: '北海道', kana: 'ほっかいどう' })!; root.append(ja);
    ja.querySelector('button')!.click(); ended(); errored();
    expect(MockAudio.instances).toHaveLength(2); expect(MockAudio.instances[1].pause).not.toHaveBeenCalled();
    expect(speech.cancel).not.toHaveBeenCalled();
    p.click(); expect(speech.speak).toHaveBeenCalledOnce();
    expect(MockAudio.instances[2].play).toHaveBeenCalledOnce();
  });

  it('interlocks active native speech with Japanese and guards stale native events', () => {
    speech.getVoices.mockReturnValue([voice('yue-HK')]); const p = prose(); p.click();
    const utterance = speech.speak.mock.calls[0][0] as MockUtterance; const ended = utterance.onend!; const errored = utterance.onerror!;
    const ja = createPronunciationPlayer({ id: 'pref-01', ja: '北海道', kana: 'ほっかいどう' })!; root.append(ja);
    ja.querySelector('button')!.click(); expect(speech.cancel).toHaveBeenCalledOnce(); ended(); errored();
    expect(MockAudio.instances).toHaveLength(1); expect(MockAudio.instances[0].pause).not.toHaveBeenCalled();
    p.click(); expect(MockAudio.instances[0].pause).toHaveBeenCalledOnce(); expect(speech.speak).toHaveBeenCalledTimes(2);
  });

  it('falls back when native voice discovery or speak throws, without trying another language', () => {
    speech.getVoices.mockImplementationOnce(() => { throw new Error('unavailable'); });
    const p = prose(); p.click(); expect(MockAudio.instances[0].play).toHaveBeenCalledOnce(); p.click();
    speech.getVoices.mockReturnValue([voice('yue-HK')]); speech.speak.mockImplementationOnce(() => { throw new Error('unavailable'); });
    p.click(); expect(MockAudio.instances[1].play).toHaveBeenCalledOnce();
  });

  it('keeps CSS scoped, selectable, mobile friendly, and keyboard focus visible', () => {
    const css = readFileSync(`${process.cwd()}/src/cantonese-player.css`, 'utf8');
    expect(css).toContain('.pf-page .cantonese-button:focus-visible'); expect(css).toContain('outline: 3px solid');
    expect(css).toContain('min-width: 44px'); expect(css).toContain('min-height: 44px');
    expect(css).toContain('[data-cantonese-state=\'playing\']'); expect(css).toContain('@media (max-width: 760px)');
    expect(css).not.toMatch(/user-select:|position:\s*fixed|url\(|@import/);
  });
});
