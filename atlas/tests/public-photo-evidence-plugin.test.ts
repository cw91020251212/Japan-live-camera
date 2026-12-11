import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sanitizePublicPhotoModule } from '../scripts/public-photo-evidence-plugin';
import { normalizeArticlePhotos } from '../src/article-photos';
import { getPrefecturePhoto } from '../src/prefecture-photos';

function transformed(name: string, raw = false): { source: string; value: any } {
  const path = resolve(__dirname, `../data/${name}`);
  const source = readFileSync(path, 'utf8');
  const result = sanitizePublicPhotoModule(path + (raw ? '?raw' : ''), source);
  expect(result).toBeTruthy();
  const emitted = JSON.parse(result!.replace(/^export default /, '').replace(/;$/, ''));
  return { source, value: raw ? JSON.parse(emitted) : emitted };
}
function expectNoKey(value: unknown, key: string): void {
  if (Array.isArray(value)) value.forEach(item => expectNoKey(item, key));
  else if (value && typeof value === 'object') {
    expect(value).not.toHaveProperty(key);
    Object.values(value).forEach(item => expectNoKey(item, key));
  }
}

describe('public photo evidence build sanitization', () => {
  it('removes article editorial notes while retaining visitor-facing rights and attribution', () => {
    const { source, value: runtimeRows } = transformed('article-photos.json', true);
    const mascot = runtimeRows.find((row: any) => row.code === '01' && row.title.includes('キュンちゃん'));
    expect(mascot).toBeTruthy();
    expectNoKey(runtimeRows, 'evidence');
    expect(mascot.photo.author).toBeTruthy();
    expect(mascot.photo.sourceUrl).toMatch(/^https:\/\//);
    expect(mascot.photo.license).toBeTruthy();
    expect(mascot.photo.licenseUrl).toMatch(/^https:\/\//);
    expect(mascot.rights.characterCredit).toContain('權利人：');
    expect(mascot.rights.characterCredit).toContain('許可範圍：');
    expect(mascot.rights.characterRightsUrl).toMatch(/^https:\/\//);
    expect(mascot.rights.creditLine).toBeTruthy();
    expect(mascot.rights.characterCredit).not.toContain('所開啟文本');
    expect(JSON.parse(source).find((row: any) => row.title.includes('キュンちゃん')).rights.evidence).toContain('visualVerification');
  });

  it('removes extra-photo evidence but retains author, source and license', () => {
    const { source, value: rows } = transformed('extra-photos.json');
    expect(rows.length).toBe(JSON.parse(source).length);
    expectNoKey(rows, 'evidence');
    for (const row of rows) {
      expect(row.author).toBeTruthy();
      expect(row.sourceUrl).toMatch(/^https:\/\//);
      expect(row.license).toBeTruthy();
      expect(row.licenseUrl).toMatch(/^https:\/\//);
    }
    expect(JSON.parse(source)[0].evidence).toBeTruthy();
  });

  it('removes full-photo approval evidence from both approval and article bundles', () => {
    const { source, value: approvals } = transformed('article-intact-photo-approvals.json');
    expect(approvals.length).toBe(JSON.parse(source).length);
    expectNoKey(approvals, 'evidence');
    expect(JSON.parse(source)[0].rights.evidence).toBeTruthy();
    const { value: articles } = transformed('article-photos.json');
    expect(articles.some((row: any) => row.rights.intactPhoto)).toBe(true);
    expectNoKey(articles, 'evidence');
  });

  it('removes nested history-photo evidence while retaining citation, attribution and license fields', () => {
    const { source, value: rows } = transformed('history-articles.json');
    expectNoKey(rows, 'evidence');
    const sourceRows = JSON.parse(source);
    const rawPhoto = JSON.stringify(sourceRows).includes('"evidence"');
    expect(rawPhoto).toBe(true);
    const photo = rows.flatMap((row: any) => row.photos ?? []).map((row: any) => row.article).find(Boolean);
    if (photo) {
      expect(photo.photo.author).toBeTruthy();
      expect(photo.photo.sourceUrl).toMatch(/^https:\/\//);
      expect(photo.photo.license).toBeTruthy();
      expect(photo.rights.termsUrl).toMatch(/^https:\/\//);
      expect(normalizeArticlePhotos([photo])).toHaveLength(1);
    }
  });

  it('removes sight-photo and mascot-embed evidence from public modules', () => {
    const { source: sightSource, value: sights } = transformed('sight-photos.json');
    expectNoKey(sights, 'evidence');
    expect(sights[0].sightName).toBeTruthy();
    expect(sights[0].sightUrl).toMatch(/^https:\/\//);
    expect(JSON.parse(sightSource)[0].evidence).toBeTruthy();

    const { source: mascotSource, value: embeds } = transformed('mascot-static-embeds.json', true);
    expectNoKey(embeds, 'evidence');
    const embed = embeds[0];
    expect(embed.title).toBeTruthy();
    expect(embed.publisher).toBeTruthy();
    expect(embed.href).toMatch(/^https:\/\//);
    expect(embed.termsUrl).toMatch(/^https:\/\//);
    expect(JSON.parse(mascotSource)[0].evidence.permissionQuote).toBeTruthy();
  });

  it('removes check dates and county-photo selection evidence but keeps visitor guide text', () => {
    const { source: guidesSource, value: guides } = transformed('local-guides.json', true);
    expectNoKey(guides, 'checkedOn');
    expect(guides['01'].items[0].title).toBeTruthy();
    expect(guides['01'].items[0].text).toBeTruthy();
    expect(JSON.parse(guidesSource)['01'].checkedOn).toBeTruthy();

    const { source: profileSource, value: profiles } = transformed('prefecture-profile-photos.json');
    expectNoKey(profiles, 'locationEvidence');
    expect(profiles['01'].url).toMatch(/^\/photos\//);
    expect(profiles['01'].creditUrl).toMatch(/^https:\/\//);
    expect(profiles['01'].sourceDescription).toBeUndefined();
    expect(JSON.stringify(JSON.parse(profileSource)['01'])).toContain('locationEvidence');
  });

  it('keeps visitor photo attribution while omitting the internal prefecture review manifest', () => {
    const photo = getPrefecturePhoto('11');
    expect(photo?.credit).toContain('CC BY');
    expect(photo?.creditUrl).toMatch(/^https:\/\//);
    expect(photo?.licenseUrl).toMatch(/^https:\/\//);
    expect(() => readFileSync(resolve(__dirname, '../public/prefecture-photo-sources.json'))).toThrow();
    const importer = readFileSync(resolve(__dirname, '../scripts/import-prefecture-photos.py'), 'utf8');
    expect(importer).not.toContain("ROOT/'public/prefecture-photo-sources.json'");
  });

  it('does not transform unrelated JSON modules and fails closed for missing evidence', () => {
    expect(sanitizePublicPhotoModule('/repo/atlas/data/unrelated.json', '{}')).toBeNull();
    const path = resolve(__dirname, '../data/article-photos.json');
    const source = JSON.parse(readFileSync(path, 'utf8'));
    delete source[0].rights.evidence;
    expect(sanitizePublicPhotoModule(path, JSON.stringify(source))).toBeNull();
  });
});
