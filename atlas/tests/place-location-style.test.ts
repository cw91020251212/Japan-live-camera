import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('place location responsive styles', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/place-location.css'), 'utf8');
  it('keeps location details readable and wraps on narrow screens', () => {
    expect(css).toContain('.place-location');
    expect(css).toContain('overflow-wrap: anywhere');
    expect(css).toContain('@media (max-width: 640px)');
  });
});
