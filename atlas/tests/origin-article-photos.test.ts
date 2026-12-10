import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
// The standalone preparation CLI intentionally has no TypeScript/runtime dependencies.
// @ts-expect-error JavaScript CLI exports are exercised directly.
import { prepareArticlePhotos, validateManifest } from '../scripts/prepare-article-photos.mjs';

const bytes = Buffer.from('89504e470d0a1a0a00000000', 'hex');
const row = { file: 'article-45-123456789abc.png', source: 'https://www.kanko-miyazaki.jp/photo.png', sha256: createHash('sha256').update(bytes).digest('hex') };
const roots: string[] = [];
function fixture(rows: unknown = [row]) {
  const root = mkdtempSync(join(tmpdir(), 'atlas-origin-'));
  roots.push(root);
  mkdirSync(join(root, 'data')); mkdirSync(join(root, 'public/photos'), { recursive: true });
  writeFileSync(join(root, 'data/article-photo-origins.json'), JSON.stringify(rows));
  return root;
}
function response(content: Buffer = bytes) { return new Response(new Uint8Array(content)); }
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

describe('deterministic origin-fetched article photos (no real network)', () => {
  it('accepts reviewed origins and rejects unsafe names, missing hashes, duplicates and unsafe hosts', () => {
    expect(validateManifest([row])).toEqual([row]);
    for (const change of [{ file: '../article-45-123456789abc.png' }, { file: 'article-48-123456789abc.png' }, { sha256: '' },
      { source: 'http://www.kanko-miyazaki.jp/a' }, { source: 'https://127.0.0.1/a' }, { source: 'https://kanko-miyazaki.jp.evil.test/a' },
      { source: 'https://user:secret@www.kanko-miyazaki.jp/a' }, { source: 'https://www.kanko-miyazaki.jp:8443/a' }]) {
      expect(() => validateManifest([{ ...row, ...change }])).toThrow();
    }
    expect(() => validateManifest([row, row])).toThrow();
  });
  it('makes no requests for an empty manifest or a hash-verified existing file', async () => {
    const fetchImpl = vi.fn(() => { throw new Error('unexpected request'); });
    await prepareArticlePhotos({ root: fixture([]), fetchImpl });
    const root = fixture(); writeFileSync(join(root, 'public/photos', row.file), bytes);
    await prepareArticlePhotos({ root, fetchImpl });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('fetches once with no credentials, verifies and atomically installs the missing asset', async () => {
    const root = fixture(); const fetchImpl = vi.fn(async () => response());
    await prepareArticlePhotos({ root, fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0]).toEqual([row.source, expect.objectContaining({ redirect: 'manual', credentials: 'omit' })]);
    expect(readFileSync(join(root, 'public/photos', row.file))).toEqual(bytes);
    expect(readdirSync(join(root, 'public/photos'))).toEqual([row.file]);
  });
  it('rejects wrong hashes/content without writing or falling back', async () => {
    for (const content of [Buffer.from('HTML'), Buffer.concat([bytes, Buffer.from('wrong')])]) {
      const root = fixture(); const fetchImpl = vi.fn(async () => response(content));
      await expect(prepareArticlePhotos({ root, fetchImpl, deployedFallback: true })).rejects.toThrow();
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      expect(existsSync(join(root, 'public/photos', row.file))).toBe(false);
      expect(readdirSync(join(root, 'public/photos'))).toEqual([]);
    }
  });
  it('never requests unsafe redirects, even when fallback is enabled', async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 302, headers: { location: 'https://127.0.0.1/private' } }));
    await expect(prepareArticlePhotos({ root: fixture(), fetchImpl, deployedFallback: true })).rejects.toThrow('Unapproved');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it('follows an approved redirect and bounds redirect loops', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: 'https://town.aya.miyazaki.jp/photo.png' } })).mockResolvedValueOnce(response());
    await prepareArticlePhotos({ root: fixture(), fetchImpl });
    expect(fetchImpl.mock.calls[1][0]).toBe('https://town.aya.miyazaki.jp/photo.png');
    const loop = vi.fn(async () => new Response(null, { status: 302, headers: { location: row.source } }));
    await expect(prepareArticlePhotos({ root: fixture(), fetchImpl: loop })).rejects.toThrow('redirects');
    expect(loop).toHaveBeenCalledTimes(8);
  });
  it('bounds unavailable retries and permits only hash-pinned deployed fallback', async () => {
    const unavailable = vi.fn(async () => new Response(null, { status: 503 }));
    await expect(prepareArticlePhotos({ root: fixture(), fetchImpl: unavailable })).rejects.toThrow('503');
    expect(unavailable).toHaveBeenCalledTimes(2);
    const fetchImpl = vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 })).mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(response());
    await prepareArticlePhotos({ root: fixture(), fetchImpl, deployedFallback: true });
    expect(fetchImpl.mock.calls[2][0]).toBe(`https://cw91020251212.github.io/Japan-live-camera/atlas/photos/${row.file}`);
  });
  it('rejects wrong deployed bytes and oversized streamed bodies', async () => {
    const wrongFallback = vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(response(Buffer.concat([bytes, Buffer.from('changed')])));
    await expect(prepareArticlePhotos({ root: fixture(), fetchImpl: wrongFallback, deployedFallback: true })).rejects.toThrow('SHA-256');
    const oversized = vi.fn(async () => new Response(new ReadableStream({ start(controller) {
      controller.enqueue(new Uint8Array(20 * 1024 * 1024 + 1)); controller.close();
    } })));
    await expect(prepareArticlePhotos({ root: fixture(), fetchImpl: oversized })).rejects.toThrow('byte limit');
    expect(oversized).toHaveBeenCalledTimes(1);
  });
  it('aborts requests at the deadline and bounds timeout retries', async () => {
    const realSetTimeout = globalThis.setTimeout;
    const timer = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((callback: () => void) => realSetTimeout(callback, 1)) as typeof setTimeout);
    const fetchImpl = vi.fn((_url: string, options: { signal: AbortSignal }) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    }));
    try {
      await expect(prepareArticlePhotos({ root: fixture(), fetchImpl })).rejects.toThrow('aborted');
      expect(fetchImpl).toHaveBeenCalledTimes(2);
    } finally { timer.mockRestore(); }
  });
  it('rejects oversized responses and mismatching local files without requests', async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { headers: { 'content-length': String(21 * 1024 * 1024) } }));
    await expect(prepareArticlePhotos({ root: fixture(), fetchImpl })).rejects.toThrow('byte limit');
    const root = fixture(); writeFileSync(join(root, 'public/photos', row.file), 'bad');
    fetchImpl.mockClear();
    await expect(prepareArticlePhotos({ root, fetchImpl })).rejects.toThrow('content');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('rejects symlinked assets without fetching', async () => {
    const root = fixture(); const outside = join(root, 'outside.png'); writeFileSync(outside, bytes);
    symlinkSync(outside, join(root, 'public/photos', row.file));
    const fetchImpl = vi.fn();
    await expect(prepareArticlePhotos({ root, fetchImpl })).rejects.toThrow('Unsafe');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
