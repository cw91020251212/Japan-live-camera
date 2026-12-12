import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/style.css', 'utf8');

describe('bundled static font faces', () => {
  it('declares the actual 800 weight rather than claiming a variable 700–900 range', () => {
    expect(existsSync('public/fonts/atlas-serif.ttf')).toBe(true);
    expect(existsSync('public/fonts/atlas-brand-800.ttf')).toBe(true);
    const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(match => match[1]);
    expect(faces).toHaveLength(2);
    expect(faces.map(face => face.match(/font-weight:\s*([^;]+)/)?.[1])).toEqual(['800', '800']);
    expect(faces[0]).toContain("url('/fonts/atlas-serif.ttf')");
    expect(faces[1]).toContain("url('/fonts/atlas-brand-800.ttf')");
    expect(faces[1]).toContain('unicode-range:U+5728,U+671B');
  });

  it('keeps the 34-glyph subset out of all non-brand serif typography', () => {
    const root = css.match(/:root\s*\{([^}]*)\}/)?.[1];
    expect(root).toBeTruthy();
    const serifStack = root?.match(/--serif:([^;]+)/)?.[1] ?? '';
    expect(serifStack).not.toContain('AtlasSerif');
    expect(serifStack).toContain("'Noto Serif TC'");
    expect(serifStack).toContain("'Noto Serif CJK TC'");
    expect(serifStack).toContain("'Songti TC'");
    expect(serifStack).toContain("'PMingLiU'");
    expect(serifStack).toContain("'Yu Mincho'");
    expect(serifStack.indexOf("'PMingLiU'")).toBeLessThan(serifStack.indexOf("'Yu Mincho'"));
    expect(serifStack).toContain('serif');
    expect(css).toContain(".brand b{font:800 23px/1.13 var(--serif)");
    expect(css).toContain('font-family:AtlasSerif');
  });
});
