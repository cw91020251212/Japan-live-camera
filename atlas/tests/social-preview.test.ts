// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildSocialPage, socialRoot } from '../scripts/social-preview';
import { PUBLIC_SITE_URL } from '../src/public-site';

const template = readFileSync('index.html', 'utf8');
const built = (path: string) => new DOMParser().parseFromString(buildSocialPage(template, path, PUBLIC_SITE_URL), 'text/html');
const og = (page: Document, key: string) => page.querySelector(`head meta[property="og:${key}"]`)?.getAttribute('content');

describe('WhatsApp and bookmark assets', () => {
  it('publishes a single early head, absolute canonical and one JPEG card on the homepage', () => {
    const page = built('');
    expect(og(page,'url')).toBe(PUBLIC_SITE_URL);
    expect(page.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(PUBLIC_SITE_URL);
    expect(og(page,'title')).toBe(page.title);
    expect(og(page,'description')).toContain('47');
    expect(page.querySelectorAll('meta[name="description"]')).toHaveLength(1);
    expect(og(page,'image')).toBe(PUBLIC_SITE_URL + 'share/fuji-v1.jpg');
    expect(og(page,'image:alt')).toContain('富士山');
    expect(Buffer.byteLength(page.head.outerHTML)).toBeLessThan(300_000);
    const bytes = readFileSync('public/share/fuji-v1.jpg');
    expect(bytes[0]).toBe(0xff); expect(bytes[1]).toBe(0xd8);
    expect(bytes.length).toBeLessThan(600_000);
    const frame=bytes.indexOf(Buffer.from([0xff,0xc0]));expect(frame).toBeGreaterThan(0);
    expect(String(bytes.readUInt16BE(frame+7))).toBe(og(page,'image:width'));
    expect(String(bytes.readUInt16BE(frame+5))).toBe(og(page,'image:height'));
  });
  it('keeps different published detail URLs and never points unrecognised builds to the live site', () => {
    const p = built('places/01');expect(og(p,'title')).toContain('北海道');expect(og(p,'url')).toBe(PUBLIC_SITE_URL+'places/01/');
    expect(og(built('map/all'),'title')).toContain('鏡頭地圖');
    expect(og(built('photo-credits.html'),'url')).toBe(PUBLIC_SITE_URL+'photo-credits.html');
    expect(og(built('404'),'url')).toBeFalsy();
    expect(socialRoot('/different-build/')).toBeNull();
    expect(socialRoot('/repo/','https://example.org')).toBe('https://example.org/repo/');
    expect(()=>socialRoot('/repo/','http://example.org')).toThrow();
  });
  it('specifies local icons in the actual sizes advertised to browsers and phones', () => {
    const manifest = JSON.parse(readFileSync('public/site.webmanifest','utf8'));
    expect(manifest.start_url).toBe('./');expect(manifest.icons.map((i:{sizes:string})=>i.sizes)).toEqual(['192x192', '512x512']);
    for (const size of [32,180,192,512]) {
      const data=readFileSync(`public/icons/fuji-${size}.png`);
      expect([data.readUInt32BE(16),data.readUInt32BE(20)]).toEqual([size,size]);
    }
    expect(built('').querySelector('link[rel="apple-touch-icon"]')?.getAttribute('sizes')).toBe('180x180');
  });
});
