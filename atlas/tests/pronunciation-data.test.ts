import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PREFECTURES } from '../src/regions';
import { getTermPronunciation, type TermPronunciation } from '../src/pronunciation-terms';

const app = process.cwd();
const terms: TermPronunciation[] = JSON.parse(readFileSync(`${app}/data/pronunciation-terms.json`, 'utf8'));
const cards = JSON.parse(readFileSync(`${app}/data/local-guides.json`, 'utf8'));
const sources = JSON.parse(readFileSync(`${app}/data/pronunciation-sources.json`, 'utf8'));
const pub = `${app}/public/audio/ja`;

describe('portable Japanese readings', () => {
  it('ships one distinct MP3 for each prefecture and published term, with a public credit entry', () => {
    const ids = [...PREFECTURES.map(p => `pref-${p.code}`), ...terms.map(t => t.id)].sort();
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(sources).sort()).toEqual(ids);
    expect(readdirSync(pub).filter(f => f.endsWith('.mp3')).sort()).toEqual(ids.map(id => id + '.mp3'));
    const credits = readFileSync(`${pub}/credits.html`, 'utf8');
    for (const id of ids) {
      const data = readFileSync(`${pub}/${id}.mp3`);
      expect(data.length, id).toBeGreaterThan(1200);
      const isMp3 = data.toString('ascii', 0, 3) === 'ID3' || (data[0] === 255 && (data[1] & 224) === 224);
      expect(isMp3, id).toBe(true);
      expect(credits).toContain(`href="${id}.mp3"`);
      const row = sources[id];
      expect(row.nameSource).toMatch(/^https:\/\//);
      if (row.kind === 'human') {
        expect(row.author).toBeTruthy();
        expect(row.sourceUrl).toMatch(/^https:\/\//);
        expect(row.license).toBeTruthy();
        expect(row.licenseUrl).toMatch(/^https:\/\//);
      } else {
        expect(row.kind).toBe('synthetic');
        expect(row.locale).toBe('ja-JP');
        expect(row.voice).toBeTruthy();
      }
    }
  });

  it('labels every prefecture with the full Japanese name and published kana', () => {
    for (const pref of PREFECTURES) {
      expect(sources[`pref-${pref.code}`]).toMatchObject({ ja: pref.ja, kana: cards[pref.code].reading });
    }
  });

  it('binds each term to the matching entry, Japanese form, kana and name source', () => {
    for (const t of terms) {
      expect(t.id).toMatch(/^term-[a-z0-9-]+$/u);
      expect(t.kana).toMatch(/^[ぁ-ゖー・]+$/u);
      expect(t.ja.trim()).toBeTruthy();
      expect(t.source).toMatch(/^https:\/\//);
      expect(sources[t.id]).toMatchObject({ ja: t.ja, kana: t.kana, nameSource: t.source });
      expect(cards[t.code].items.some((i: { title: string }) => i.title === t.title)).toBe(true);
      expect(getTermPronunciation(t.code, t.title)).toEqual(t);
    }
    expect(getTermPronunciation('00', 'missing')).toBeUndefined();
  });
});
