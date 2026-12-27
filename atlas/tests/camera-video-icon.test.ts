import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');

describe('YouTube video camera icon', () => {
  it('uses a solid-filled camera silhouette for the red mask', () => {
    const rule = css.match(/a\[href\*="youtube\.com"\][\s\S]*?\{([^}]+)\}/)?.[1];
    expect(rule).toBeDefined();

    const encodedSvg = rule?.match(/(?:-webkit-)?mask:\s*url\("data:image\/svg\+xml,([^"]+)"\)/)?.[1];
    expect(encodedSvg).toBeDefined();
    const svg = decodeURIComponent(encodedSvg ?? '');
    expect(svg).toMatch(/<rect\b[^>]*\bfill=['"]black['"]/);
    expect(svg).toMatch(/<path\b[^>]*\bfill=['"]black['"]/);
    expect(svg).not.toMatch(/fill=['"]none['"]/);
  });
});
