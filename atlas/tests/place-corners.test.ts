// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(`${process.cwd()}/${path}`, 'utf8');
const place = read('src/place-corners.css');
const photo = read('src/photo-credits-corners.css');
const audio = read('public/audio/ja/credits-corners.css');

function rules(css: string): CSSStyleRule[] {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  const result = Array.from(style.sheet!.cssRules) as CSSStyleRule[];
  style.remove();
  return result;
}

describe('place and credits corner CSS contracts (not browser layout checks)', () => {
  it('loads the locality layer last and uses only locality scopes', () => {
    const renderer = read('src/prefecture-page.ts');
    expect(renderer.indexOf("import './place-corners.css'")).toBeGreaterThan(renderer.indexOf("import './place-edition.css'"));
    for (const rule of rules(place)) {
      expect(rule.selectorText).toMatch(/^(?:\.pf-page|\.place-main \.error-block)/);
      expect(rule.style.length).toBe(1);
      expect(rule.style[0]).toBe('border-radius');
    }
    expect(place).toContain('.pf-page :is(a, button, summary)');
    expect(place).toContain('[data-travel-target]:is(:target, :focus-visible)');
    expect(place).not.toMatch(/\.pf-hero\s*\{|\.pf-sight\s*\{|\.pf-resource\s*\{|\.lg-category\s*\{|\.lg-fact\s*\{/);
  });

  it('rounds photos themselves and the separate hero caption, without container clipping', () => {
    const media = rules(place).filter(rule => /\.pf-(?:photo|extra-image)/.test(rule.selectorText));
    expect(media).toHaveLength(4);
    expect(media.find(rule => rule.selectorText.endsWith('.pf-photo-image'))?.style.getPropertyValue('border-radius')).toBe('var(--atlas-radius-panel, 12px) var(--atlas-radius-panel, 12px) 0 0');
    expect(media.find(rule => rule.selectorText.endsWith('.pf-photo-credit'))?.style.getPropertyValue('border-radius')).toBe('0 0 var(--atlas-radius-panel, 12px) var(--atlas-radius-panel, 12px)');
    for (const css of [place, photo, audio]) {
      expect(css).not.toMatch(/(?:overflow|clip-path|position|object-fit|aspect-ratio|height|background|border|outline)\s*:/);
    }
  });

  it('keeps photo credits independently scoped, including its reading controls', () => {
    const entry = read('src/photo-credits.ts');
    expect(entry.indexOf("import './photo-credits-corners.css'")).toBeGreaterThan(entry.indexOf("import './explore-priority.css'"));
    for (const rule of rules(photo)) expect(rule.selectorText.startsWith('.photo-credit-page ')).toBe(true);
    expect(photo).toContain('.reading-dialog');
    expect(photo).toContain('.reading-inner fieldset label');
    expect(photo).toContain('.reading-example');
  });

  it('provides fallback tokens on all independently loaded corner rules', () => {
    for (const css of [place, photo, audio]) {
      expect(css).toContain('var(--atlas-radius-control, 8px)');
      expect(css).toContain('var(--atlas-radius-inner, 6px)');
      expect(css).not.toMatch(/var\(--atlas-radius-[a-z]+\)/);
    }
    expect(photo).toContain('var(--atlas-radius-panel, 12px)');
  });

  it('wires static audio credits and preserves that wiring in its generator', () => {
    const wiring = '</style><link rel="stylesheet" href="credits-corners.css"></head><body class="audio-credit-page">';
    expect(read('public/audio/ja/credits.html')).toContain(wiring);
    expect(read('scripts/build-pronunciation-credits.mjs')).toContain(wiring);
    for (const rule of rules(audio)) expect(rule.selectorText.startsWith('.audio-credit-page ')).toBe(true);
    expect(audio).toContain('outline-offset: 3px');
    expect(audio).not.toMatch(/\.audio-credit-page li\s*\{/);
  });
});
