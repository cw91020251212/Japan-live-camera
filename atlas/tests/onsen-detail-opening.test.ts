// @vitest-environment jsdom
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
afterEach(() => { root.remove(); document.body.classList.remove('mt-mountain-detail-open'); vi.restoreAllMocks(); });

describe('opening onsen details', () => {
  it('hides the empty details panel until a directory item is selected', async () => {
    mountOnsenMap(root, new URLSearchParams());
    const detail = root.querySelector<HTMLElement>('.on-detail')!;
    expect(detail.hidden).toBe(true);
    expect(detail.textContent).not.toContain('選擇溫泉區，查看詳細資料。');
    root.querySelector<HTMLButtonElement>('.on-select-area')!.click();
    expect(detail.hidden).toBe(false);
    await vi.waitFor(() => expect(detail.querySelector('.on-detail-title')?.textContent).toContain('登別溫泉'));
  });

  it('shows the selected details when a map marker is clicked', async () => {
    mountOnsenMap(root, new URLSearchParams());
    const detail = root.querySelector<HTMLElement>('.on-detail')!;
    root.querySelector<HTMLElement>('.mt-marker[title*="草津"]')!.click();
    expect(detail.hidden).toBe(false);
    await vi.waitFor(() => expect(detail.querySelector('.on-detail-title')?.textContent).toContain('草津溫泉'));
  });

  it('shows details when an area is selected in the URL', async () => {
    mountOnsenMap(root, new URLSearchParams({ area: '10:草津温泉' }));
    const detail = root.querySelector<HTMLElement>('.on-detail')!;
    expect(detail.hidden).toBe(false);
    await vi.waitFor(() => expect(detail.querySelector('.on-detail-title')?.textContent).toContain('草津溫泉'));
  });

  it('opens a visible, closable detail panel from a directory card', async () => {
    mountOnsenMap(root, new URLSearchParams());
    const card = root.querySelector<HTMLElement>('.on-area-card')!;
    card.querySelector<HTMLButtonElement>('.on-select-area')!.click();
    const dialog = root.querySelector<HTMLElement>('.on-detail-dialog')!;
    expect(dialog.hidden).toBe(false);
    await vi.waitFor(() => expect(dialog.querySelector('.on-detail-title')?.textContent).toContain('登別溫泉'));
    expect(dialog.textContent).toContain('排行榜與評分');
    expect(dialog.querySelector('.on-area-videos a')?.getAttribute('href')).toMatch(/^https:\/\//);
    dialog.querySelector<HTMLButtonElement>('.mt-dialog-close')!.click();
    expect(dialog.hidden).toBe(true);
    expect(document.activeElement).toBe(card.querySelector('.on-select-area'));
  });

  it('opens full details from a map popup despite Leaflet stopping click bubbling', async () => {
    mountOnsenMap(root, new URLSearchParams());
    const marker = root.querySelector<HTMLElement>('.mt-marker[title*="草津"]')!;
    marker.click();
    const popupButton = root.querySelector<HTMLButtonElement>('.leaflet-popup .mt-popup-detail')!;
    expect(popupButton).toBeTruthy();
    popupButton.click();
    const dialog = root.querySelector<HTMLElement>('.on-detail-dialog')!;
    expect(dialog.hidden).toBe(false);
    await vi.waitFor(() => expect(dialog.querySelector('.on-detail-title')?.textContent).toContain('草津溫泉'));
    expect(dialog.querySelector('.on-ranking-card a')?.getAttribute('href')).toMatch(/^https:\/\//);
    expect(dialog.querySelector('.on-area-videos a')?.getAttribute('href')).toMatch(/^https:\/\//);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(dialog.hidden).toBe(true);
  });

  it('shows and focuses map-popup details within the fullscreen map', async () => {
    mountOnsenMap(root, new URLSearchParams());
    root.querySelector<HTMLButtonElement>('.ma-map-fullscreen')!.click();
    const frame = root.querySelector<HTMLElement>('.on-map-frame')!;
    expect(frame.classList.contains('is-fullscreen')).toBe(true);
    root.querySelector<HTMLElement>('.mt-marker[title*="草津"]')!.click();
    frame.querySelector<HTMLButtonElement>('.leaflet-popup .mt-popup-detail')!.click();
    const dialog = root.querySelector<HTMLElement>('.on-detail-dialog')!;
    expect(frame.contains(dialog)).toBe(true);
    expect(dialog.closest('[inert], [aria-hidden="true"]')).toBeNull();
    expect(dialog.hidden).toBe(false);
    expect(document.activeElement).toBe(dialog.querySelector('.mt-dialog-close'));
    await vi.waitFor(() => expect(dialog.querySelector('.on-detail-title')?.textContent).toContain('草津溫泉'));
  });
});
