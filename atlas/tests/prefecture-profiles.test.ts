import {existsSync, readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {describe, expect, it} from 'vitest';
import {getPrefectureProfile} from '../src/prefecture-profiles';
import {getPrefecturePhoto} from '../src/prefecture-photos';
import {NAGANO_PHOTO} from '../src/nagano-photo';

const codes = Array.from({length: 47}, (_, i) => String(i + 1).padStart(2, '0'));
const slugs = 'hokkaido aomori iwate miyagi akita yamagata fukushima ibaraki tochigi gunma saitama chiba tokyo kanagawa niigata toyama ishikawa fukui yamanashi nagano gifu shizuoka aichi mie shiga kyoto osaka hyogo nara wakayama tottori shimane okayama hiroshima yamaguchi tokushima kagawa ehime kochi fukuoka saga nagasaki kumamoto oita miyazaki kagoshima okinawa'.split(' ');
const editorial = JSON.parse(readFileSync('data/prefecture-profiles.editorial.json', 'utf8')) as {
  code: string; name: string; intro: string; supportTerms: string[];
  relatedLinks?: {label: string; url: string; note?: string}[];
}[];
const existingPhotos = JSON.parse(readFileSync('data/prefecture-profile-photos.json', 'utf8')) as Record<string, {
  url: string; alt: string; credit: string; creditUrl: string; licenseUrl: string; locationEvidence: string; provenance: string;
}>;
const report = JSON.parse(readFileSync('docs/prefecture-profiles-sources.json', 'utf8')) as {
  indexUrl: string; indexStatus: number; concurrency: number; indexSha256: string;
  pages: {code: string; name: string; url: string; finalUrl: string; status: number; checkedAt: string;
    htmlSha256: string; title: string; heading: string; headings: string[]; labelCount: number;
    intro: string; matchedTerms: string[]; evidenceExcerpt: string;
    publicUrl: string; publicFinalUrl: string; publicStatus: number; publicTitle: string; publicHeading: string;
  }[];
};

describe('JNTO-backed prefecture profiles', () => {
  it('returns 47 distinct, finished Traditional Chinese intros and sources in JIS code order', () => {
    expect(editorial.map(item => item.code)).toEqual(codes);
    expect(report.pages.map(item => item.code)).toEqual(codes);
    const profiles = codes.map(getPrefectureProfile);
    expect(new Set(profiles.map(item => item.intro)).size).toBe(47);
    expect(new Set(profiles.map(item => item.sourceUrl)).size).toBe(47);
    for (const [index, profile] of profiles.entries()) {
      expect(profile.intro).toBe(editorial[index].intro);
      expect(profile.relatedLinks ?? []).toEqual(editorial[index].relatedLinks ?? []);
      expect(profile.intro.length).toBeGreaterThan(35);
      expect(profile.intro.length).toBeLessThan(160);
      expect(profile.intro.match(/。/g)?.length).toBe(2);
      expect(profile.intro).not.toMatch(/草稿|待補|值得一遊|應有盡有|本站鏡頭|即時畫面可見/);
      expect(profile.sourceName).toBe(`日本政府觀光局（JNTO）・${editorial[index].name}`);
      expect(new URL(profile.sourceUrl).hostname).toBe('www.japan.travel');
      expect(new URL(profile.sourceUrl).pathname.split('/').filter(Boolean).at(-1)).toBe(slugs[index]);
      expect(new URL(profile.sourceUrl).searchParams.get('language')).toBe('tw');
    }
  });

  it('includes only the approved county resources and returns independent link records', () => {
    const expected: Record<string, string[]> = {
      '01': ['知床世界自然遺產', '日本北部繩文史前遺址群', '北海道官方旅遊網站'],
      '02': ['青森官方觀光PR影片'],
      '32': ['石見銀山・龍源寺間步通行公告', '石見銀山官方通行管制圖（2026年12月15日）'],
      '35': ['Motonosumi Shrine（元乃隅神社）參拜公告'],
      '43': ['熊本城天守開放資訊', '熊本城整體修復公告（2026年8月7日）'],
    };
    for (const [code, labels] of Object.entries(expected)) {
      expect(getPrefectureProfile(code).relatedLinks?.map(link => link.label)).toEqual(labels);
    }

    const first = getPrefectureProfile('01');
    first.relatedLinks![0].label = '已修改';
    expect(getPrefectureProfile('01').relatedLinks?.[0].label).toBe('知床世界自然遺產');
  });

  it('preserves successful actual HTTP GET verification, page identity and fact excerpts for each official page', () => {
    expect(report.indexUrl).toBe('https://www.japan.travel/en/destinations/');
    expect(report.indexStatus).toBe(200);
    expect(report.concurrency).toBeGreaterThanOrEqual(1);
    expect(report.concurrency).toBeLessThanOrEqual(8);
    expect(report.indexSha256).toMatch(/^[a-f0-9]{64}$/);
    for (const [index, page] of report.pages.entries()) {
      expect(page.status).toBe(200);
      expect(page.finalUrl).toBe(page.url);
      expect(page.publicUrl).toBe(getPrefectureProfile(page.code).sourceUrl);
      expect(page.publicStatus).toBe(200);
      expect(page.publicFinalUrl).toBe(page.publicUrl);
      expect(page.publicUrl).toBe(page.url.replace('/en/', '/tw/') + '?language=tw');
      const name = editorial[index].name.replace(/[縣府都]$/, '');
      expect(page.publicTitle).toContain(name);
      expect(page.publicHeading).toContain(name);
      expect(page.title).toContain(page.name);
      expect(page.heading).toContain(page.name);
      expect(page.htmlSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(Number.isNaN(Date.parse(page.checkedAt))).toBe(false);
      expect(page.headings.length).toBeGreaterThan(0);
      expect(page.labelCount).toBeGreaterThan(0);
      expect(page.intro).toBe(editorial[index].intro);
      expect(page.matchedTerms).toEqual(editorial[index].supportTerms);
      expect(page.evidenceExcerpt.length).toBeGreaterThan(0);
      expect(page.evidenceExcerpt.length).toBeLessThanOrEqual(100);
      expect(page).not.toHaveProperty('paragraphs');
    }
  });

  it('assigns existing licensed photographs only to their documented prefectures, without duplicate assets', () => {
    const expected: Record<string, string> = {
      '01': '/photos/seasons/otaru.webp', '02': '/photos/tohoku.webp',
      '04': '/photos/seasons/onsen-autumn.webp', '06': '/photos/seasons/onsen.webp',
      '13': '/photos/kanto.webp', '19': '/photos/chubu.webp', '26': '/photos/kansai.webp',
      '34': '/photos/chugoku.webp', '36': '/photos/shikoku.webp', '43': '/photos/kyushu.webp',
    };
    expect(Object.fromEntries(Object.entries(existingPhotos).map(([code, photo]) => [code, photo.url]))).toEqual(expected);
    const used = codes.map(code => getPrefectureProfile(code).photo).filter(photo => photo !== undefined);
    expect(new Set(used.map(photo => photo!.url)).size).toBe(used.length);
    for (const code of codes) {
      const photo = getPrefectureProfile(code).photo;
      const expectedPhoto = code === '20' ? NAGANO_PHOTO : (existingPhotos[code] ?? getPrefecturePhoto(code));
      if (!expectedPhoto) {expect(photo).toBeUndefined(); continue;}
      expect(photo?.url).toBe(expectedPhoto.url);
      expect(photo?.alt).toBeTruthy();
      expect(photo?.credit).toBeTruthy();
      expect(photo?.creditUrl).toMatch(/^https:\/\//);
      expect(photo?.licenseUrl).toMatch(/^https:\/\//);
      expect(existsSync(`public${photo!.url}`)).toBe(true);
      expect(readFileSync(`public${photo!.url}`).subarray(8, 12).toString()).toBe('WEBP');
    }
    for (const photo of Object.values(existingPhotos)) {
      expect(photo.locationEvidence.length).toBeGreaterThan(15);
      expect(photo.provenance).toMatch(/^docs\//);
      expect(photo.credit).toContain('WebP');
      expect(photo.creditUrl).not.toContain('japan.travel');
    }
    // A regional cover is not reused as every prefecture's image.
    expect(getPrefectureProfile('22').photo?.url).not.toBe('/photos/chubu.webp');
    expect(getPrefectureProfile('37').photo?.url).not.toBe('/photos/shikoku.webp');
  });

  it('rejects invalid or inherited keys and does not expose mutable shared records', () => {
    for (const code of ['', '0', '1', '00', '48', '001', '北海道', '__proto__', 'constructor']) {
      expect(() => getPrefectureProfile(code)).toThrow(RangeError);
    }
    const first = getPrefectureProfile('01');
    first.intro = 'changed';
    if (first.photo) first.photo.alt = 'changed';
    expect(getPrefectureProfile('01').intro).toBe(editorial[0].intro);
    expect(getPrefectureProfile('01').photo?.alt).toBe(existingPhotos['01'].alt);
  });

  it.runIf(process.env.JNTO_LIVE === '1')('rechecks all 47 official pages from their shared index over actual HTTP', () => {
    const stdout = execFileSync('python3', ['scripts/verify-prefecture-profiles.py', '--concurrency', '4'], {
      encoding: 'utf8', timeout: 300000,
    });
    expect(stdout.match(/HTTP 200; identity\/template OK/g)).toHaveLength(47);
    expect(stdout).toContain('47/47 verified');
    expect(stdout).toContain('Generated 47 distinct profiles');
  }, 310000);
});
