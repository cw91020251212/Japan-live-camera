// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { readFileSync } from 'node:fs';
import { bindAtlasFullscreen } from '../src/atlas-fullscreen';

let sheet: HTMLElement, toggle: HTMLButtonElement, outside: HTMLButtonElement;
let layout: Mock<() => void>, closeList: Mock<() => void>;
let cleanup: () => void;
let native: Element | null;
function change(element: Element | null) {
  native = element; document.dispatchEvent(new Event('fullscreenchange'));
}
function deferred() {
  let resolve!: () => void, reject!: (reason?: unknown) => void;
  const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function request(fn: () => Promise<void>) {
  const mock = vi.fn(fn);
  Object.defineProperty(sheet, 'requestFullscreen', { value: mock, configurable: true });
  return mock;
}
function escape(target: EventTarget = toggle) {
  const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  target.dispatchEvent(e); return e;
}
function tab(shiftKey = false) {
  const e = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
  document.activeElement!.dispatchEvent(e); return e;
}
const flush = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };
beforeEach(() => {
  document.body.innerHTML = `<header><button id="outside">選單</button></header><main class="map-main"><section class="pa-atlas"><h1>位置圖</h1><div class="pa-sheet"><button id="toggle"></button><button id="list" aria-expanded="false">範圍</button><svg tabindex="0"></svg><button id="last">縮放</button></div><footer aria-hidden="false" inert="existing">頁尾</footer></section></main>`;
  sheet = document.querySelector('.pa-sheet')!;
  toggle = document.querySelector('#toggle')!;
  outside = document.querySelector('#outside')!;
  layout = vi.fn<() => void>();
  closeList = vi.fn<() => void>(() => document.querySelector('#list')?.setAttribute('aria-expanded', 'false'));
  native = null;
  Object.defineProperty(document, 'fullscreenElement', { get: () => native, configurable: true });
  Object.defineProperty(document, 'exitFullscreen', { value: vi.fn(async () => change(null)), configurable: true });
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  cleanup = bindAtlasFullscreen(sheet, toggle, layout, closeList);
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  document.body.removeAttribute('style'); document.documentElement.removeAttribute('style');
  delete (document as unknown as Record<string, unknown>).fullscreenElement;
  delete (document as unknown as Record<string, unknown>).exitFullscreen;
  vi.restoreAllMocks(); vi.unstubAllGlobals();
});

describe('atlas fullscreen CSS fallback', () => {
  it('provides visible labels, immediate sheet-wide mode and isolation without native support', () => {
    expect(toggle.textContent).toBe('全螢幕');
    expect(toggle.classList.contains('pa-fullscreen')).toBe(true);
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    outside.focus(); toggle.click();
    expect(sheet.classList.contains('is-fullscreen')).toBe(true);
    expect(toggle.textContent).toBe('退出全螢幕');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.body.style.position).toBe('fixed');
    expect(outside.closest('header')!.hasAttribute('inert')).toBe(true);
    expect(document.querySelector('h1')!.getAttribute('aria-hidden')).toBe('true');
    expect(document.querySelector('main')!.hasAttribute('inert')).toBe(false);
    expect(document.querySelector('main')!.classList.contains('pa-fullscreen-ancestor')).toBe(true);
    expect(sheet.parentElement!.classList.contains('pa-fullscreen-ancestor')).toBe(true);
    expect(document.activeElement).toBe(toggle);
    expect(closeList).toHaveBeenCalledOnce(); expect(layout).toHaveBeenCalledOnce();
    toggle.click();
    expect(sheet.classList.contains('is-fullscreen')).toBe(false);
    expect(toggle.textContent).toBe('全螢幕');
    expect(document.activeElement).toBe(outside);
    expect(document.querySelector('header')!.hasAttribute('inert')).toBe(false);
    expect(document.querySelector('footer')!.getAttribute('inert')).toBe('existing');
    expect(document.querySelector('footer')!.getAttribute('aria-hidden')).toBe('false');
    expect(sheet.hasAttribute('tabindex')).toBe(false);
  });
  it('restores exact prior overflow priority, body styles and document scroll', () => {
    document.documentElement.style.setProperty('overflow', 'scroll', 'important');
    const rootStyle = document.documentElement.style;
    // jsdom 27 drops inline CSS priorities; model the browser readback and verify the restore call.
    vi.spyOn(rootStyle, 'getPropertyPriority').mockImplementation(name => name === 'overflow' && rootStyle.getPropertyValue(name) === 'scroll' ? 'important' : '');
    const restoreRootStyle = vi.spyOn(rootStyle, 'setProperty');
    document.body.style.cssText = 'overflow:auto;position:relative;top:12px;left:4px;width:85%;color:red';
    const before = document.body.style.cssText;
    vi.spyOn(window, 'scrollX', 'get').mockReturnValue(23);
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(456);
    toggle.click();
    expect(document.body.style.top).toBe('-456px');
    expect(document.body.style.left).toBe('-23px');
    escape();
    expect(document.body.style.cssText).toBe(before);
    expect(rootStyle.getPropertyValue('overflow')).toBe('scroll');
    expect(rootStyle.getPropertyPriority('overflow')).toBe('important');
    expect(restoreRootStyle).toHaveBeenLastCalledWith('overflow', 'scroll', 'important');
    expect(window.scrollTo).toHaveBeenLastCalledWith(23, 456);
  });
  it('cycles keyboard focus and redirects focus when inert is unsupported', () => {
    toggle.click();
    const last = document.querySelector<HTMLButtonElement>('#last')!;
    last.focus(); expect(tab().defaultPrevented).toBe(true); expect(document.activeElement).toBe(toggle);
    expect(tab(true).defaultPrevented).toBe(true); expect(document.activeElement).toBe(last);
    outside.focus(); expect(document.activeElement).toBe(toggle);
    toggle.click(); outside.focus(); expect(document.activeElement).toBe(outside);
  });
  it('closes an expanded dropdown before fullscreen and respects consumed Escape', () => {
    toggle.click();
    document.querySelector('#list')!.setAttribute('aria-expanded', 'true');
    closeList.mockClear();
    escape(); expect(closeList).toHaveBeenCalledOnce();
    expect(sheet.classList.contains('is-fullscreen')).toBe(true);
    const consume = (e: Event) => e.preventDefault();
    toggle.addEventListener('keydown', consume);
    escape(); expect(sheet.classList.contains('is-fullscreen')).toBe(true);
    toggle.removeEventListener('keydown', consume);
    escape(); expect(sheet.classList.contains('is-fullscreen')).toBe(false);
  });
  it('leaves fullscreen before a map popup opens an external detail view', () => {
    const detail = document.createElement('button'); detail.className = 'mt-popup-detail'; detail.textContent = '詳細資料'; sheet.append(detail);
    toggle.click(); expect(sheet.classList.contains('is-fullscreen')).toBe(true);
    detail.click();
    expect(sheet.classList.contains('is-fullscreen')).toBe(false);
    expect(document.querySelector('header')!.hasAttribute('inert')).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });
  it('leaves fullscreen when a popup detail button is rendered outside the sheet', () => {
    const popup = document.createElement('div');
    const detail = document.createElement('button'); detail.className = 'mt-popup-detail'; detail.textContent = '詳細資料';
    popup.append(detail); document.body.append(popup);
    toggle.click(); expect(sheet.classList.contains('is-fullscreen')).toBe(true);
    detail.click();
    expect(sheet.classList.contains('is-fullscreen')).toBe(false);
    expect(popup.hasAttribute('inert')).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });
  it('observes new chrome and restores only the attributes/classes it changed', async () => {
    sheet.classList.add('custom'); toggle.click();
    const chrome = document.createElement('aside'); document.body.append(chrome);
    await flush();
    expect(chrome.hasAttribute('inert')).toBe(true);
    toggle.click(); expect(chrome.hasAttribute('inert')).toBe(false);
    expect(sheet.className).toBe('pa-sheet custom');
    expect(document.querySelector('main')!.className).toBe('map-main');
  });
});

describe('native fullscreen enhancement and request races', () => {
  it('requests the sheet in click activation and follows native entry and Escape exit', async () => {
    const pending = deferred(); const nativeRequest = request(() => pending.promise);
    toggle.click(); expect(nativeRequest).toHaveBeenCalledOnce();
    expect(sheet.classList.contains('is-fullscreen')).toBe(true);
    change(sheet); expect(toggle.getAttribute('aria-pressed')).toBe('true');
    pending.resolve(); await flush();
    change(null); expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(document.body.style.overflow).toBe('');
  });
  it('uses document.exitFullscreen from the visible exit button', async () => {
    request(async () => change(sheet));
    toggle.click(); await flush(); toggle.click(); await flush();
    expect(document.exitFullscreen).toHaveBeenCalledOnce();
    expect(toggle.textContent).toBe('全螢幕'); expect(native).toBeNull();
  });
  it('notifies layout again when asynchronous native exit completes after CSS exit', async () => {
    const ending = deferred();
    Object.defineProperty(document, 'exitFullscreen', { value: vi.fn(() => ending.promise), configurable: true });
    request(async () => change(sheet));
    toggle.click(); await flush(); toggle.click(); layout.mockClear();
    change(null); ending.resolve(); await flush();
    expect(layout).toHaveBeenCalledOnce();
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
  });
  it('adopts a successful pending request into surviving CSS re-entry without reviving exited state', async () => {
    const pending = deferred(); request(() => pending.promise);
    toggle.click(); toggle.click(); toggle.click();
    native = sheet; pending.resolve(); await flush();
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    change(null); expect(toggle.getAttribute('aria-pressed')).toBe('false');
  });
  it.each(['throw', 'reject'])('keeps CSS mode when the native API denies via %s', async kind => {
    request(() => { if (kind === 'throw') throw Error('permission denied'); return Promise.reject(Error('iframe policy')); });
    toggle.click(); await flush();
    expect(sheet.classList.contains('is-fullscreen')).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
    escape(); expect(sheet.classList.contains('is-fullscreen')).toBe(false);
  });
  it('does not resurrect UI on late rejection after exit', async () => {
    const pending = deferred(); request(() => pending.promise);
    toggle.click(); toggle.click(); const calls = layout.mock.calls.length;
    pending.reject(Error('denied')); await flush();
    expect(toggle.textContent).toBe('全螢幕'); expect(document.body.style.overflow).toBe('');
    expect(layout).toHaveBeenCalledTimes(calls);
  });
  it('exits a late successful native request after CSS exit', async () => {
    const pending = deferred(); request(() => pending.promise);
    toggle.click(); escape(); change(sheet); pending.resolve(); await flush();
    expect(document.exitFullscreen).toHaveBeenCalledOnce();
    expect(native).toBeNull(); expect(toggle.getAttribute('aria-pressed')).toBe('false');
  });
  it('does not duplicate native requests on rapid exit/re-entry, nor let stale rejection exit it', async () => {
    const pending = deferred(); const nativeRequest = request(() => pending.promise);
    toggle.click(); toggle.click(); toggle.click();
    expect(nativeRequest).toHaveBeenCalledOnce();
    pending.reject(); await flush();
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    escape(); expect(toggle.getAttribute('aria-pressed')).toBe('false');
  });
  it('does not exit another element already in native fullscreen', () => {
    native = outside; const nativeRequest = request(async () => undefined);
    toggle.click(); toggle.click();
    expect(nativeRequest).not.toHaveBeenCalled(); expect(document.exitFullscreen).not.toHaveBeenCalled();
  });
});

describe('layout and lifecycle cleanup', () => {
  it('notifies on transitions, resize/orientation and visual viewport changes, only while active', () => {
    cleanup(); const viewport = new EventTarget(); vi.stubGlobal('visualViewport', viewport);
    cleanup = bindAtlasFullscreen(sheet, toggle, layout, closeList);
    toggle.click(); layout.mockClear();
    window.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('orientationchange'));
    viewport.dispatchEvent(new Event('resize')); viewport.dispatchEvent(new Event('scroll'));
    expect(layout).toHaveBeenCalledTimes(4);
    toggle.click(); layout.mockClear();
    window.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('orientationchange'));
    viewport.dispatchEvent(new Event('resize')); change(null);
    expect(layout).not.toHaveBeenCalled();
  });
  it('destroys on a non-persisted pagehide and restores focus/scroll/chrome', () => {
    const type = 'pagehide';
    outside.focus(); toggle.click(); window.dispatchEvent(new Event(type));
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(document.body.style.overflow).toBe(''); expect(document.activeElement).toBe(outside);
    layout.mockClear(); toggle.click(); escape(); window.dispatchEvent(new Event('resize'));
    expect(layout).not.toHaveBeenCalled();
  });
  it.each(['pagehide', 'popstate', 'hashchange'])('keeps the control usable when the same document returns after %s', type => {
    toggle.click();
    window.dispatchEvent(type === 'pagehide' ? new PageTransitionEvent(type, { persisted: true }) : new Event(type));
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    toggle.click(); expect(toggle.getAttribute('aria-pressed')).toBe('true');
    escape(); expect(document.body.style.overflow).toBe('');
  });
  it('destroys on unmount, handles pending native success, and cleanup is idempotent', async () => {
    const pending = deferred(); request(() => pending.promise);
    toggle.click(); sheet.remove(); await flush(); cleanup(); cleanup();
    expect(document.body.style.overflow).toBe('');
    change(sheet); pending.resolve(); await flush();
    expect(document.exitFullscreen).toHaveBeenCalledOnce(); expect(native).toBeNull();
    layout.mockClear(); window.dispatchEvent(new Event('resize')); expect(layout).not.toHaveBeenCalled();
  });
  it('has an explicit high-specificity fixed viewport contract without OS screen sizing', () => {
    const css = readFileSync('src/atlas-fullscreen.css', 'utf8');
    expect(css).toContain('html body .pa-sheet.pa-sheet.pa-sheet.is-fullscreen');
    for (const rule of ['position: fixed !important', 'inset: 0 !important', 'width: 100% !important', 'width: 100vw !important', 'height: 100% !important', 'height: 100dvh !important', 'max-width: none !important', 'transform: none !important']) expect(css).toContain(rule);
    const source = readFileSync('src/atlas-fullscreen.ts', 'utf8');
    expect(source).not.toMatch(/screen\.(width|height)|window\.top|window\.parent/);
  });
});
