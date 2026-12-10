import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { getMascotStaticEmbeds, normalizeMascotStaticEmbeds, type MascotStaticEmbed } from '../src/mascot-static-embeds';

const manifest: MascotStaticEmbed[] = JSON.parse(readFileSync('data/mascot-static-embeds.json', 'utf8'));
describe('published reviewed mascot static records', () => {
  it('accepts every exact checked-in record, with no ambiguous identities or duplicated original works', () => {
    expect(Array.isArray(manifest)).toBe(true);
    expect(normalizeMascotStaticEmbeds(manifest)).toEqual(manifest);
    expect(new Set(manifest.map(item => `${item.code}:${item.title}`)).size).toBe(manifest.length);
    expect(new Set(manifest.map(item => item.imageUrl)).size).toBe(manifest.length);
    expect(new Set(manifest.map(item => item.sourcePage)).size).toBe(manifest.length);
    for (const item of manifest) expect(getMascotStaticEmbeds(item.code)).toContainEqual(item);
  });
  it('keeps local banners byte-identical to the reviewed original and refuses downloaded video covers', () => {
    for (const item of manifest) {
      expect(item.mode).not.toBe('official-cover');
      if (!item.localAsset) continue;
      expect(item.mode).toBe('banner'); expect(item.localAsset.unmodified).toBe(true);
      expect(item.imageUrl).toBe(item.localAsset.path); expect(item.href).toBe(item.mandatoryHref);
      const bytes = readFileSync(`public${item.localAsset.path}`);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(item.localAsset.sha256);
      if (item.localAsset.path.endsWith('.gif')) {
        expect(bytes.subarray(0, 6).toString('ascii')).toMatch(/^GIF8[79]a$/);
        expect(item.width).toBe(bytes.readUInt16LE(6)); expect(item.height).toBe(bytes.readUInt16LE(8));
      }
      if (item.localAsset.path.endsWith('.png')) {
        expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
        expect(item.width).toBe(bytes.readUInt32BE(16)); expect(item.height).toBe(bytes.readUInt32BE(20));
      }
      if (item.localAsset.path.endsWith('.jpg')) expect(bytes.subarray(0, 2).toString('hex')).toBe('ffd8');
    }
  });
});
