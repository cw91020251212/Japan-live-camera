// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { bindAtlasFullscreen } from '../src/atlas-fullscreen';

function cssValue(property:string,value:string):string {
  const style=document.createElement('span').style;
  style.setProperty(property,value);
  return style.getPropertyValue(property);
}

describe('heritage fullscreen icon control', () => {
  let cleanup: (() => void) | undefined;

  afterEach(() => {
    cleanup?.();
    cleanup = undefined;
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('preserves its SVGs while updating accessible labels on entry and exit', () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    document.body.innerHTML = `<main class="wh-map-frame"><button type="button" data-icon-only aria-label="全螢幕" aria-pressed="false"><svg class="wh-expand" aria-hidden="true"></svg><svg class="wh-collapse" aria-hidden="true"></svg></button></main>`;
    const sheet = document.querySelector<HTMLElement>('.wh-map-frame')!;
    const button = sheet.querySelector<HTMLButtonElement>('button')!;
    const expand = button.querySelector('.wh-expand');
    const collapse = button.querySelector('.wh-collapse');
    cleanup = bindAtlasFullscreen(sheet, button, () => undefined, () => undefined);

    expect(button.textContent?.trim()).toBe('');
    expect(button.getAttribute('aria-label')).toBe('全螢幕');
    button.click();
    expect(sheet.classList.contains('is-fullscreen')).toBe(true);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('退出全螢幕');
    expect(button.getAttribute('title')).toBe('退出全螢幕');
    expect(button.textContent?.trim()).toBe('');
    expect(button.querySelector('.wh-expand')).toBe(expand);
    expect(button.querySelector('.wh-collapse')).toBe(collapse);

    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    window.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(sheet.classList.contains('is-fullscreen')).toBe(false);
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.getAttribute('aria-label')).toBe('全螢幕');
    expect(button.getAttribute('title')).toBe('全螢幕');
    expect(button.textContent?.trim()).toBe('');
    expect(button.querySelector('.wh-expand')).toBe(expand);
    expect(button.querySelector('.wh-collapse')).toBe(collapse);
  });

  it('defines the fixed icon-button dimensions and pressed-state icon selectors in the shipped CSS', () => {
    const css = readFileSync('src/heritage-fullscreen.css', 'utf8');
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    const rules = Array.from(style.sheet!.cssRules).filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule);
    const matching = (selector: string) => rules.find(rule => rule.selectorText === selector)?.style;
    const button = matching('.wh-fullscreen');
    const icon = matching('.wh-fullscreen svg');

    expect(button).toBeDefined();
    expect(button?.getPropertyValue('width')).toBe('34px');
    expect(button?.getPropertyValue('height')).toBe('34px');
    expect(button?.getPropertyValue('padding')).toBe(cssValue('padding','0'));
    expect(button?.getPropertyValue('border-radius')).toBe('4px');
    expect(button?.getPropertyValue('font-size')).toBe(cssValue('font-size','0'));
    expect(icon?.getPropertyValue('width')).toBe('18px');
    expect(icon?.getPropertyValue('height')).toBe('18px');

    expect(button?.getPropertyValue('display')).toBe('grid');
    expect(icon?.getPropertyValue('display')).toBe('block');
    const hidden = rules.filter(rule => rule.style.getPropertyValue('display') === 'none').flatMap(rule => rule.selectorText.split(',').map(selector => selector.trim()));
    expect(hidden).toContain('.wh-fullscreen[aria-pressed="true"] .wh-expand');
    expect(hidden).toContain('.wh-fullscreen[aria-pressed="false"] .wh-collapse');
  });
});
