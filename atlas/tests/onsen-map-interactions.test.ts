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
  it('moves to a prefecture even when its onsen have no verified coordinates', () => {
    mountOnsenMap(root, new URLSearchParams());
    const fit = vi.spyOn(L.Map.prototype, 'fitBounds');
    root.querySelector<HTMLButtonElement>('.pa-picker-toggle')!.click();
    root.querySelector<HTMLButtonElement>('[data-pref-code="11"]')!.click();
    expect(fit).toHaveBeenCalled();
    expect(root.querySelector('.on-status')?.textContent).toContain('2 個溫泉區');
  });
});
