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
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('floating quick-scroll controls', () => {
  it('uses solid up and down triangles like the reference controls', () => {
    mountQuickScroll();
    expect(document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:first-child')?.textContent).toBe('▲');
    expect(document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:last-child')?.textContent).toBe('▼');
  });

  it('shows only the down control at the top of a long page', () => {
    mountQuickScroll();

    expect(document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:first-child')?.hidden).toBe(true);
    expect(document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:last-child')?.hidden).toBe(false);
  });

  it('smoothly scrolls two screen-heights per tap and stops at page bounds', () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 5000 });
    Object.defineProperty(document.body, 'scrollHeight', { configurable: true, value: 5000 });
    mountQuickScroll();
    const up = document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:first-child')!;
    const down = document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:last-child')!;

    scrollY = 2400;
    window.dispatchEvent(new Event('scroll'));
    expect(up.hidden).toBe(false);
    up.click();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 800, behavior: 'smooth' });
    scrollY = 3000;
    down.click();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 4200, behavior: 'smooth' });
  });

  it('scrolls to the top on a 500 ms press and ignores its follow-up click', () => {
    vi.useFakeTimers();
    mountQuickScroll();
    const up = document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:first-child')!;
    scrollY = 500;
    window.dispatchEvent(new Event('scroll'));

    up.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(500);
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });
    window.dispatchEvent(new Event('pointerup'));
    up.click();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('does not mistake releasing a long hold for a two-screen tap', () => {
    vi.useFakeTimers();
    mountQuickScroll();
    const down = document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:last-child')!;
    down.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(500);
    scrollY = 1000;
    vi.advanceTimersByTime(2000);
    window.dispatchEvent(new Event('pointerup'));
    down.click();

    expect(scrollTo).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('treats a release before 500 ms as one normal two-screen tap', () => {
    vi.useFakeTimers();
    mountQuickScroll();
    const down = document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:last-child')!;

    down.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(499);
    window.dispatchEvent(new Event('pointerup'));
    down.click();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1000, behavior: 'smooth' });
    vi.advanceTimersByTime(10);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('scrolls to the bottom on a 500 ms press', () => {
    vi.useFakeTimers();
    mountQuickScroll();
    const down = document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:last-child')!;
    down.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(500);
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1000, behavior: 'smooth' });
    window.dispatchEvent(new Event('pointerup'));
    vi.useRealTimers();
  });

  it('keeps a held descent active until scrollY reaches the page bottom', () => {
    vi.useFakeTimers();
    mountQuickScroll();
    const down = document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:last-child')!;
    scrollY = 300;
    down.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(500);
    scrollY = 500;
    vi.advanceTimersByTime(1600);

    expect(scrollTo).toHaveBeenCalledTimes(2);
    window.dispatchEvent(new Event('pointerup'));
    vi.useRealTimers();
  });

  it('continues to the new bottom when content expands during a held scroll', async () => {
    vi.useFakeTimers();
    mountQuickScroll();
    const down = document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:last-child')!;
    down.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(500);
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 1000, behavior: 'smooth' });

    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 2800 });
    Object.defineProperty(document.body, 'scrollHeight', { configurable: true, value: 2800 });
    document.body.append(document.createElement('div'));
    await Promise.resolve();

    expect(scrollTo).toHaveBeenLastCalledWith({ top: 2000, behavior: 'smooth' });
    window.dispatchEvent(new Event('pointerup'));
    vi.useRealTimers();
  });

  it('hides both controls when the page does not need scrolling', () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 850 });
    Object.defineProperty(document.body, 'scrollHeight', { configurable: true, value: 850 });
    mountQuickScroll();

    expect(document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:first-child')?.hidden).toBe(true);
    expect(document.querySelector<HTMLButtonElement>('.atlas-quick-scroll button:last-child')?.hidden).toBe(true);
  });
});
