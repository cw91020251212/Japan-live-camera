// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bindQuickScroll } from '../src/quick-scroll';

let scrollY = 0;
let scrollTo: ReturnType<typeof vi.fn>;
let unbind: (() => void) | undefined;

function mountQuickScroll(): void {
  unbind = bindQuickScroll(document);
}

beforeEach(() => {
  document.body.innerHTML = '<main id="main"></main>';
  scrollY = 0;
  unbind = undefined;
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 1800 });
  Object.defineProperty(document.body, 'scrollHeight', { configurable: true, value: 1800 });
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => {
  unbind?.();
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('floating quick-scroll controls', () => {
  it('uses solid up and down triangles like the reference controls', () => {
    mountQuickScroll();
    expect(document.querySelector<HTMLButtonElement>('[aria-label="回到頁面頂部"]')?.textContent).toBe('▲');
    expect(document.querySelector<HTMLButtonElement>('[aria-label="前往頁面底部"]')?.textContent).toBe('▼');
  });

  it('shows only the down control at the top of a long page', () => {
    mountQuickScroll();

    expect(document.querySelector<HTMLButtonElement>('[aria-label="回到頁面頂部"]')?.hidden).toBe(true);
    expect(document.querySelector<HTMLButtonElement>('[aria-label="前往頁面底部"]')?.hidden).toBe(false);
  });

  it('returns to the top or jumps to the bottom when activated', () => {
    mountQuickScroll();
    const up = document.querySelector<HTMLButtonElement>('[aria-label="回到頁面頂部"]')!;
    const down = document.querySelector<HTMLButtonElement>('[aria-label="前往頁面底部"]')!;

    down.click();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1000, behavior: 'instant' });

    scrollY = 500;
    window.dispatchEvent(new Event('scroll'));
    expect(up.hidden).toBe(false);
    up.click();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'instant' });
  });

  it('hides both controls when the page does not need scrolling', () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 850 });
    Object.defineProperty(document.body, 'scrollHeight', { configurable: true, value: 850 });
    mountQuickScroll();

    expect(document.querySelector<HTMLButtonElement>('[aria-label="回到頁面頂部"]')?.hidden).toBe(true);
    expect(document.querySelector<HTMLButtonElement>('[aria-label="前往頁面底部"]')?.hidden).toBe(true);
  });
});
