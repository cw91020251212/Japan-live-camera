import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { getArticlePhotos, normalizeArticlePhotos, type ArticlePhoto } from '../src/article-photos';

// This suite intentionally imports the real module/data without vi.mock. Empty is
// permitted while editors stage photos; the test title reports actual coverage.
const raw: unknown = JSON.parse(readFileSync('data/article-photos.json', 'utf8'));
const rowCount = Array.isArray(raw) ? raw.length : 'invalid';

function verifyAssets(photos: Pick<ArticlePhoto['photo'], 'url' | 'width' | 'height'>[], publicDir: string): void {
  const root = realpathSync(publicDir);
  const files = photos.map(photo => {
    expect(photo.url).toMatch(/^\/photos\/article-(?:0[1-9]|[1-3][0-9]|4[0-7])-[a-z0-9]+(?:-[a-z0-9]+)*\.(?:webp|jpg|png)$(?![\s\S])/);
    const file = realpathSync(resolve(root, photo.url.slice(1)));
    const within = relative(root, file);
    expect(within && within !== '..' && !within.startsWith(`..${sep}`) && !isAbsolute(within), `asset escapes public directory: ${photo.url}`).toBeTruthy();
    expect(statSync(file).isFile(), `asset is not a file: ${photo.url}`).toBe(true);
    return file;
  });
  // Always invoke the decoder, even with no rows, so a missing Pillow dependency
  // cannot silently pass. Load actual bytes rather than trusting metadata/headers.
  const decoded = JSON.parse(execFileSync('python3', ['-c', `
import io, json, sys
from PIL import Image
result = []
for path in json.load(sys.stdin):
    with open(path, 'rb') as source:
        data = source.read()
    with Image.open(io.BytesIO(data)) as image:
        image.load()
        result.append({'width': image.width, 'height': image.height, 'format': image.format})
print(json.dumps(result))
`], { input: JSON.stringify(files), encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] })) as { width: number; height: number; format: string }[];
  expect(decoded).toHaveLength(photos.length);
  photos.forEach((photo, index) => {
    expect(decoded[index], photo.url).toMatchObject({ width: photo.width, height: photo.height });
    const format = photo.url.endsWith('.webp') ? 'WEBP' : photo.url.endsWith('.jpg') ? 'JPEG' : 'PNG';
    expect(decoded[index].format, `bytes disagree with filename: ${photo.url}`).toBe(format);
  });
}

describe('real reviewed article photo data', () => {
  it(`normalizes every shipped row and verifies safe files and decoded dimensions (${rowCount} rows)`, () => {
    expect(Array.isArray(raw), 'article data must be an array').toBe(true);
    const rows = raw as unknown[];
    rows.forEach((row, index) => {
      expect(normalizeArticlePhotos([row]), `article row ${index} must not be silently discarded`).toHaveLength(1);
    });
    const photos = normalizeArticlePhotos(rows);
    expect(photos, 'duplicate targets, files or existing originals must not silently discard shipped rows').toHaveLength(rows.length);
    for (const code of new Set(photos.map(item => item.code))) {
      expect(getArticlePhotos(code)).toEqual(photos.filter(item => item.code === code));
    }
    verifyAssets(photos.map(item => item.photo), resolve('public'));
  }, 20_000); // Real per-file decoding grows with coverage; remains bounded under parallel suites.

  it('detects mismatched dimensions, corrupt bytes, traversal and symlink escapes even when real data is empty', () => {
    const temp = mkdtempSync(join(tmpdir(), 'atlas-article-assets-'));
    try {
      const root = join(temp, 'public'); mkdirSync(join(root, 'photos'), { recursive: true });
      const url = '/photos/article-01-test.png'; const path = join(root, url.slice(1));
      execFileSync('python3', ['-c', 'from PIL import Image; import sys; Image.new("RGB", (3, 2)).save(sys.argv[1])', path]);
      expect(() => verifyAssets([{ url, width: 3, height: 2 }], root)).not.toThrow();
      expect(() => verifyAssets([{ url, width: 2, height: 3 }], root)).toThrow();
      expect(() => verifyAssets([{ url: '/photos/../outside.png', width: 3, height: 2 }], root)).toThrow();
      expect(() => verifyAssets([{ url: '/photos/article-01-missing.png', width: 3, height: 2 }], root)).toThrow();
      writeFileSync(path, 'not image bytes');
      expect(() => verifyAssets([{ url, width: 3, height: 2 }], root)).toThrow();
      const outside = join(temp, 'outside.png'); writeFileSync(outside, 'outside public');
      rmSync(path); symlinkSync(outside, path);
      expect(() => verifyAssets([{ url, width: 3, height: 2 }], root)).toThrow();
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });
});
