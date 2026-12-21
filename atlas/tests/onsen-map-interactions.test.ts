// @vitest-environment jsdom
import L from 'leaflet';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountOnsenMap } from '../src/onsen-map';

vi.hoisted(() => {
  Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', { configurable: true, value: () => ({}) });
});

let root: HTMLElement;
beforeEach(() => {
  history.replaceState({}, '', '/onsen/');
  root = document.createElement('main'); document.body.append(root);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500);
});
afterEach(() => { root.remove(); vi.restoreAllMocks(); });

describe('onsen map interactions', () => {
  it('loads with a ready map and the original prefecture picker', () => {
    expect(() => mountOnsenMap(root, new URLSearchParams())).not.toThrow();
    expect(root.querySelector('.pa-picker-toggle')).toBeTruthy();
    expect(root.querySelectorAll('.mt-marker')).toHaveLength(60);
  });
  it('uses the supplied hot-spring icon and the shorter section labels', () => {
    mountOnsenMap(root, new URLSearchParams());
    const toggle = root.querySelector<HTMLButtonElement>('.pa-picker-toggle')!;
    expect(toggle.textContent).toBe('');
    expect(toggle.getAttribute('aria-label')).toBe('選都道府縣');
    expect(toggle.querySelector('img')?.getAttribute('src')).toContain('icons/onsen-picker-icon.png');
    expect(root.querySelector('.on-tab[data-tab="areas"]')?.textContent).toBe('溫泉區地圖');
    expect(root.querySelector('.on-tab[data-tab="baths"]')?.textContent).toContain('免費足湯');
    expect(root.querySelector('.on-baths-panel h2')?.textContent).toBe('免費足湯');
  });
  it('moves the bottom edge with the drag direction', () => {
    mountOnsenMap(root, new URLSearchParams());
    const frame = root.querySelector<HTMLElement>('.on-map-frame')!;
    const handle = root.querySelector<HTMLButtonElement>('.on-map-resize-handle')!;
    expect(handle.getAttribute('role')).toBe('slider');
    handle.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientY: 400 }));
    window.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientY: 300 }));
    expect(frame.style.height).toBe('420px');
    expect(handle.getAttribute('aria-valuenow')).toBe('420');
    window.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientY: 500 }));
    expect(frame.style.height).toBe('600px');
    expect(handle.getAttribute('aria-valuenow')).toBe('600');
    window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientY: 500 }));
  });
  it('marks the selected directory item as pressed', () => {
    mountOnsenMap(root, new URLSearchParams());
    const button = root.querySelector<HTMLButtonElement>('.on-select-area')!;
    button.click();
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });
  it('keeps area details concise while retaining ranking sources and videos', () => {
    mountOnsenMap(root, new URLSearchParams({ area: '10:草津温泉' }));
    const detail = root.querySelector<HTMLElement>('.on-detail')!;
    expect(detail.querySelector('.on-characteristics')).toBeNull();
    expect(detail.querySelector('.on-ranking-context')).toBeNull();
    expect(detail.textContent).toContain('排行榜與評分');
    expect(detail.querySelector('.on-ranking-card a')).toBeTruthy();
    expect(detail.querySelector('.on-area-videos a')).toBeTruthy();
  });
  it('keeps the page when a search form is submitted', () => {
    mountOnsenMap(root, new URLSearchParams());
    const event = new Event('submit', { bubbles: true, cancelable: true });
    root.querySelector<HTMLFormElement>('.on-controls')!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
  it('keeps the search field accessible while removing the visible label and reset control', () => {
    mountOnsenMap(root, new URLSearchParams());
    const controls = root.querySelector<HTMLFormElement>('.on-controls')!;
    expect(controls.querySelectorAll('input')).toHaveLength(1);
    expect(controls.querySelector('label, button')).toBeNull();
    expect(controls.querySelector<HTMLInputElement>('.on-search')?.getAttribute('aria-label')).toBe('搜尋溫泉區');
    expect(controls.querySelector('.on-reset')).toBeNull();
    expect(root.querySelector('.on-status')?.classList.contains('on-status-sr-only')).toBe(true);
  });
  it('moves to a prefecture even when its onsen have no verified coordinates', () => {
    mountOnsenMap(root, new URLSearchParams());
    const fit = vi.spyOn(L.Map.prototype, 'fitBounds');
    root.querySelector<HTMLButtonElement>('.pa-picker-toggle')!.click();
    root.querySelector<HTMLButtonElement>('[data-pref-code="11"]')!.click();
    expect(fit).toHaveBeenCalled();
    expect(root.querySelector('.on-status')?.textContent).toContain('2 個溫泉區');
    expect(root.querySelector('.pa-picker-toggle img')).toBeTruthy();
  });
  it('supports keyboard adjustment of the map height', () => {
    mountOnsenMap(root, new URLSearchParams());
    const frame = root.querySelector<HTMLElement>('.on-map-frame')!;
    const handle = root.querySelector<HTMLButtonElement>('.on-map-resize-handle')!;
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    expect(frame.style.height).toBe('540px');
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
    expect(handle.getAttribute('aria-valuenow')).toBe('680');
  });
});
