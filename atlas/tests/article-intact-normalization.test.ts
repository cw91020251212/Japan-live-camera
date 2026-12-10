// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { scopePagesSource } from '../scripts/pages-plugin';

const reviewed = JSON.parse(readFileSync('data/article-intact-photo-approvals.json', 'utf8'));
afterEach(() => {
  vi.doUnmock('../data/article-photos.json?raw');
  vi.doUnmock('../data/article-intact-photo-approvals.json?raw');
  vi.resetModules();
});

describe('intact normalized approval registration', () => {
  it('keeps the strict hash-bound manifest filename canonical in a Pages subdirectory build', () => {
    const source = readFileSync('src/article-photos.ts', 'utf8');
    const transformed = scopePagesSource(source, 'src/article-photos.ts', '/Japan-live-camera/atlas/', ['photos']);
    const comparison = transformed.match(/&& p\.url === (.+)/)![1];
    const canonical = new Function('item', 'r', `return ${comparison}`);
    for (const row of reviewed) {
      expect(canonical(row, row.rights)).toBe(row.photo.url);
      expect(canonical(row, { ...row.rights, sourceSha256: 'a'.repeat(64) })).not.toBe(row.photo.url);
    }
  });

  it('binds a transformed second pass to the exact approved immutable raw import', async () => {
    const raw = structuredClone(reviewed[0]);
    raw.photo.author = ` ${raw.photo.author} `;
    raw.rights.evidence += '\n';
    vi.resetModules();
    vi.doMock('../data/article-photos.json?raw', () => ({ default: JSON.stringify([raw]) }));
    vi.doMock('../data/article-intact-photo-approvals.json?raw', () => ({ default: JSON.stringify([raw]) }));
    const { getArticlePhotos, normalizeArticlePhotos } = await import('../src/article-photos');
    const normalized = getArticlePhotos(raw.code)[0];
    expect(normalized).toBeDefined();
    expect(normalized.photo.author).toBe(raw.photo.author.trim());
    expect(normalized.rights.evidence).toBe(raw.rights.evidence.trim());
    expect(normalized).not.toEqual(raw);
    expect(normalizeArticlePhotos([normalized])).toEqual([normalized]);
    for (const group of ['photo', 'rights'] as const) {
      for (const key of Object.keys(normalized[group])) {
        const forged: any = structuredClone(normalized);
        const value = forged[group][key];
        forged[group][key] = typeof value === 'number' ? value + 1 : typeof value === 'boolean' ? !value : value + ' forged';
        expect(normalizeArticlePhotos([forged]), `${group}.${key}`).toEqual([]);
      }
    }
    const forged: any = structuredClone(normalized); forged.rights.sourceSha256 = 'a'.repeat(64);
    forged.photo.url = `/photos/article-${raw.code}-intact-${forged.rights.sourceSha256}.jpg`;
    expect(normalizeArticlePhotos([forged])).toEqual([]);
  });

  it('does not register normalized caller copies when the immutable raw import was not approved', async () => {
    const raw = structuredClone(reviewed[0]); raw.rights.evidence += '\n';
    const unsigned = structuredClone(raw); unsigned.photo.author += ' unsigned';
    vi.resetModules();
    vi.doMock('../data/article-photos.json?raw', () => ({ default: JSON.stringify([unsigned]) }));
    vi.doMock('../data/article-intact-photo-approvals.json?raw', () => ({ default: JSON.stringify([raw]) }));
    const { getArticlePhotos, normalizeArticlePhotos } = await import('../src/article-photos');
    expect(getArticlePhotos(raw.code)).toEqual([]);
    const candidate = normalizeArticlePhotos([raw])[0];
    expect(candidate).toBeDefined();
    expect(normalizeArticlePhotos([candidate])).toEqual([]);
  });
});
