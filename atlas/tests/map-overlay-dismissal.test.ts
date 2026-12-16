// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { bindMapOverlayDismissal } from '../src/map-overlay-dismissal';

describe('map overlay dismissal', () => {
  it('closes an open details menu when the map background is pressed', () => {
    document.body.innerHTML = '<main><details open><summary>工具</summary><button>選項</button></details><div class="map"></div></main>';
    const root = document.querySelector('main') as HTMLElement;
    const map = root.querySelector('.map') as HTMLElement;
    const unbind = bindMapOverlayDismissal(root);

    map.dispatchEvent(new Event('pointerdown', { bubbles: true }));

    expect(root.querySelector('details')?.open).toBe(false);
    unbind();
  });

  it('keeps the menu under the pointer open and closes a different open menu', () => {
    document.body.innerHTML = '<main><details class="first" open><summary>第一個</summary></details><details class="second" open><summary>第二個</summary></details></main>';
    const root = document.querySelector('main') as HTMLElement;
    const second = root.querySelector('.second summary') as HTMLElement;
    const unbind = bindMapOverlayDismissal(root);

    second.dispatchEvent(new Event('pointerdown', { bubbles: true }));

    expect(root.querySelector('.first')?.hasAttribute('open')).toBe(false);
    expect(root.querySelector('.second')?.hasAttribute('open')).toBe(true);
    unbind();
  });
});
