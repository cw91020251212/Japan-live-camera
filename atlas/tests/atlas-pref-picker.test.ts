// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { bindPrefecturePicker, type PrefecturePicker } from '../src/atlas-pref-picker';
import { PREFECTURES } from '../src/regions';

const instances: PrefecturePicker[] = [];
afterEach(() => {
  instances.splice(0).forEach(api => api.destroy());
  document.body.replaceChildren();
  vi.restoreAllMocks();
});
function setup() {
  document.body.innerHTML = '<div class="pa-sheet"><div class="pa-topbar"><div class="pa-picker"></div></div><button class="map">地圖</button></div><button class="outside">外部</button>';
  const host = document.querySelector<HTMLElement>('.pa-picker')!;
  const onPick = vi.fn();
  const api = bindPrefecturePicker(host, onPick);
  instances.push(api);
  const toggle = host.querySelector<HTMLButtonElement>('.pa-picker-toggle')!;
  const panel = host.querySelector<HTMLElement>('.pa-picker-panel')!;
  const options = Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-pref-code]'));
  return { host, onPick, api, toggle, panel, options };
}
function key(target: HTMLElement, value: string) {
  const event = new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}
function touch(target: HTMLElement, type: string, y: number, count = 1) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'touches', { value: Array.from({ length: count }, () => ({ clientY: y })) });
  target.dispatchEvent(event);
  return event;
}

describe('in-map prefecture picker', () => {
  it('mounts one compact trigger and all 47 actual prefectures in numeric order, without links or native selects', () => {
    const { host, toggle, panel, options } = setup();
    expect(toggle.textContent).toBe('選都道府縣');
    expect(toggle.type).toBe('button');
    expect(host.querySelectorAll('.pa-picker-toggle')).toHaveLength(1);
    expect(host.querySelectorAll('.pa-picker-panel')).toHaveLength(1);
    expect(host.querySelector('select, a')).toBeNull();
    expect(options).toHaveLength(47);
    expect(options.map(button => button.dataset.prefCode)).toEqual(Array.from({ length: 47 }, (_, i) => String(i + 1).padStart(2, '0')));
    expect(options.map(button => button.getAttribute('aria-label'))).toEqual(PREFECTURES.map(pref => pref.zh));
    expect(options.every(button => button.type === 'button' && button.tabIndex === -1)).toBe(true);
    expect(panel.hidden).toBe(true);
    expect(panel.getAttribute('role')).toBe('listbox');
    expect(toggle.getAttribute('aria-haspopup')).toBe('listbox');
    expect(toggle.getAttribute('aria-controls')).toBe(panel.id);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('shows the current prefecture in the compact caption without invoking callbacks', () => {
    const { api, toggle, options, onPick } = setup();
    api.setCurrent('20');
    expect(options.filter(button => button.getAttribute('aria-selected') === 'true')).toEqual([options[19]]);
    expect(toggle.getAttribute('aria-label')).toContain('長野縣');
    expect(toggle.textContent).toBe('長野縣');
    api.setCurrent('47');
    expect(options[19].getAttribute('aria-selected')).toBe('false');
    expect(options[46].getAttribute('aria-selected')).toBe('true');
    api.setCurrent('invalid');
    expect(options.every(button => button.getAttribute('aria-selected') === 'false')).toBe(true);
    api.setCurrent(null);
    expect(toggle.getAttribute('aria-label')).toBe('選都道府縣');
    expect(onPick).not.toHaveBeenCalled();
  });

  it('opens at current option and reselects the same prefecture to fit again, without navigation', () => {
    const { api, toggle, panel, options, onPick } = setup();
    const initialURL = location.href;
    const push = vi.spyOn(history, 'pushState');
    const replace = vi.spyOn(history, 'replaceState');
    api.setCurrent('13');
    for (let i = 0; i < 2; i++) {
      toggle.click();
      expect(panel.hidden).toBe(false);
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(document.activeElement).toBe(options[12]);
      options[12].querySelector('span')!.click();
      expect(panel.hidden).toBe(true);
      expect(document.activeElement).toBe(toggle);
    }
    expect(onPick.mock.calls).toEqual([['13'], ['13']]);
    expect(location.href).toBe(initialURL);
    expect(push).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it('supports Enter, Space, arrows, Home, End and Escape with roving option focus', () => {
    const { toggle, panel, options, onPick } = setup();
    expect(key(toggle, 'Enter').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(options[0]);
    key(options[0], 'ArrowDown');
    expect(document.activeElement).toBe(options[1]);
    key(options[1], 'End');
    expect(document.activeElement).toBe(options[46]);
    key(options[46], 'ArrowDown');
    expect(document.activeElement).toBe(options[46]);
    key(options[46], 'ArrowUp');
    expect(document.activeElement).toBe(options[45]);
    key(options[45], 'Home');
    key(options[0], 'ArrowUp');
    expect(document.activeElement).toBe(options[0]);
    expect(options.filter(button => button.tabIndex === 0)).toEqual([options[0]]);
    key(options[0], 'Enter');
    expect(onPick).toHaveBeenLastCalledWith('01');
    expect(document.activeElement).toBe(toggle);
    key(toggle, ' ');
    key(options[0], 'Escape');
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(toggle);
    expect(options.every(button => button.tabIndex === -1)).toBe(true);
    key(toggle, 'ArrowUp');
    expect(document.activeElement).toBe(options[46]);
    key(options[46], ' ');
    expect(onPick).toHaveBeenLastCalledWith('47');
  });

  it('does not trap Tab, and closes when focus leaves the picker', () => {
    const { toggle, panel, options } = setup();
    toggle.click();
    expect(key(options[0], 'Tab').defaultPrevented).toBe(false);
    const outside = document.querySelector<HTMLButtonElement>('.outside')!;
    outside.focus();
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(outside);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('handles focus leaving with a null relatedTarget after the focus transition', async () => {
    const { toggle, panel, options } = setup();
    toggle.click();
    options[0].blur();
    await Promise.resolve();
    expect(panel.hidden).toBe(true);
  });

  it('closes on an outside pointer without blocking map gestures or stealing outside focus', () => {
    const { toggle, panel, options, host } = setup();
    const sheet = document.querySelector<HTMLElement>('.pa-sheet')!;
    const map = document.querySelector<HTMLElement>('.map')!;
    const handler = vi.fn();
    sheet.addEventListener('pointerdown', handler);
    toggle.click();
    options[0].dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
    expect(panel.hidden).toBe(false);
    expect(handler).not.toHaveBeenCalled();
    expect(host.contains(document.activeElement)).toBe(true);
    const outsideEvent = new Event('pointerdown', { bubbles: true, composed: true, cancelable: true });
    map.dispatchEvent(outsideEvent);
    expect(panel.hidden).toBe(true);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(outsideEvent.defaultPrevented).toBe(false);
    map.focus();
    expect(document.activeElement).toBe(map);
  });

  it('keeps option keyboard events and clicks from reaching map controls', () => {
    const { host, toggle, options } = setup();
    const handler = vi.fn();
    host.parentElement!.addEventListener('keydown', handler);
    host.parentElement!.addEventListener('click', handler);
    toggle.click();
    key(options[0], 'ArrowDown');
    options[1].click();
    expect(handler).not.toHaveBeenCalled();
  });

  it('contains wheel scroll at both edges while allowing native list scrolling in the middle', () => {
    const { host, toggle, panel } = setup();
    toggle.click();
    Object.defineProperties(panel, { clientHeight: { value: 200 }, scrollHeight: { value: 2100 } });
    const mapWheel = vi.fn();
    host.parentElement!.addEventListener('wheel', mapWheel);
    const wheel = (deltaY: number) => {
      const event = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
      panel.dispatchEvent(event);
      return event;
    };
    panel.scrollTop = 0;
    expect(wheel(-30).defaultPrevented).toBe(true);
    expect(wheel(30).defaultPrevented).toBe(false);
    panel.scrollTop = 700;
    expect(wheel(30).defaultPrevented).toBe(false);
    panel.scrollTop = 1900;
    expect(wheel(30).defaultPrevented).toBe(true);
    expect(wheel(-30).defaultPrevented).toBe(false);
    expect(mapWheel).not.toHaveBeenCalled();
  });

  it('contains touch overscroll and multi-touch inside the panel without disabling list scrolling', () => {
    const { toggle, panel } = setup();
    toggle.click();
    Object.defineProperties(panel, { clientHeight: { value: 200 }, scrollHeight: { value: 2100 } });
    panel.scrollTop = 0;
    touch(panel, 'touchstart', 100);
    expect(touch(panel, 'touchmove', 120).defaultPrevented).toBe(true);
    panel.scrollTop = 500;
    touch(panel, 'touchstart', 100);
    expect(touch(panel, 'touchmove', 80).defaultPrevented).toBe(false);
    panel.scrollTop = 1900;
    touch(panel, 'touchstart', 100);
    expect(touch(panel, 'touchmove', 80).defaultPrevented).toBe(true);
    expect(touch(panel, 'touchmove', 80, 2).defaultPrevented).toBe(true);
  });

  it('scrolls only the panel when keyboard focus reaches an offscreen option', () => {
    const { toggle, panel, options } = setup();
    Object.defineProperty(panel, 'clientHeight', { value: 220 });
    Object.defineProperties(options[46], { offsetTop: { value: 2024 }, offsetHeight: { value: 44 } });
    toggle.click();
    key(options[0], 'End');
    expect(panel.scrollTop).toBe(1848);
    key(options[46], 'Home');
    expect(panel.scrollTop).toBe(0);
  });

  it('measures remaining room below the trigger within the current map', () => {
    const { toggle, panel } = setup();
    const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} });
    vi.spyOn(document.querySelector('.pa-sheet')!, 'getBoundingClientRect').mockReturnValue(rect(0, 0, 320, 240));
    vi.spyOn(toggle, 'getBoundingClientRect').mockReturnValue(rect(8, 8, 150, 44));
    toggle.click();
    expect(panel.style.getPropertyValue('--pa-picker-room')).toBe('174px');
    expect(panel.style.getPropertyValue('--pa-picker-width')).toBe('304px');
  });

  it('public close restores panel focus, destroy removes handlers, and rebind never duplicates controls', () => {
    const { host, api, toggle, panel, onPick } = setup();
    toggle.click();
    api.close();
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(toggle);
    const replacement = bindPrefecturePicker(host, onPick);
    instances.push(replacement);
    expect(host.querySelectorAll('.pa-picker-toggle')).toHaveLength(1);
    expect(host.querySelectorAll('[data-pref-code]')).toHaveLength(47);
    toggle.click();
    expect(panel.hidden).toBe(true);
    expect(onPick).not.toHaveBeenCalled();
    replacement.destroy();
    replacement.destroy();
    replacement.setCurrent('20');
    replacement.close();
    expect(host.children).toHaveLength(0);
  });

  it('uses unique ARIA panel IDs across independent picker hosts', () => {
    const { panel } = setup();
    const other = document.createElement('div');
    document.body.append(other);
    const api = bindPrefecturePicker(other, vi.fn());
    instances.push(api);
    expect(other.querySelector('.pa-picker-panel')!.id).not.toBe(panel.id);
  });

  it('scopes styles and constrains responsive list scrolling without a fixed overlay or body scroll lock', () => {
    const css = readFileSync('src/atlas-pref-picker.css', 'utf8');
    expect(css).toContain('width: min(320px, calc(100vw - 32px)');
    expect(css).toContain('var(--pa-sheet-h, 100svh)');
    expect(css).toContain('var(--pa-picker-room');
    expect(css).toContain('top: calc(100% + 6px)');
    expect(css).toContain('overflow-y: auto');
    expect(css).toContain('overscroll-behavior: contain');
    expect(css).toContain('touch-action: pan-y');
    expect(css).toContain('orientation: landscape');
    expect(css).not.toMatch(/position:\s*fixed|(?:^|\n)\s*(?:body|html)\b/);
    expect(css).toContain('height: 34px');
    expect(css).toContain('min-height: 34px');
    expect(css).toContain(":root[data-reading-size='xl'] .pa-picker .pa-picker-toggle");
    expect(css).toContain('min-height: 44px');
    expect(css).toContain('.pa-picker-panel[hidden]');
  });
});
