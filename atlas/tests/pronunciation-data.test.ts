import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PREFECTURES } from '../src/regions';
import { getTermPronunciation, getTermPronunciations, type TermPronunciation } from '../src/pronunciation-terms';

const app = process.cwd();
const terms: TermPronunciation[] = JSON.parse(readFileSync(`${app}/data/pronunciation-terms.json`, 'utf8'));
const cards = JSON.parse(readFileSync(`${app}/data/local-guides.json`, 'utf8'));
const sources = JSON.parse(readFileSync(`${app}/data/pronunciation-sources.json`, 'utf8'));
const sights = JSON.parse(readFileSync(`${app}/data/prefecture-sights.json`, 'utf8'));
const audit = JSON.parse(readFileSync(`${app}/docs/pronunciation-association-audit.json`, 'utf8'));
const pub = `${app}/public/audio/ja`;

describe('portable Japanese readings', () => {
  it('ships one distinct MP3 for each prefecture and published term, with a public credit entry', () => {
    const ids = [...new Set([...PREFECTURES.map(p => `pref-${p.code}`), ...terms.map(t => t.id)])].sort();
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(sources)).toHaveLength(336);
    for (const id of ids) expect(sources[id]).toBeTruthy();
    const manifestIds = Object.keys(sources).sort();
    expect(readdirSync(pub).filter(f => f.endsWith('.mp3')).sort()).toEqual(manifestIds.map(id => id + '.mp3'));
    const credits = readFileSync(`${pub}/credits.html`, 'utf8');
    for (const id of manifestIds) {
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
      const extended = t as TermPronunciation & { category?: string; articleSource?: string };
      if (extended.category === 'sight-vocabulary') {
        expect(sights[t.code].some((i: { name: string; url: string }) => i.name === t.title && i.url === extended.articleSource)).toBe(true);
      } else {
        expect(cards[t.code].items.some((i: { title: string; url: string }) => i.title === t.title && (!extended.articleSource || i.url === extended.articleSource))).toBe(true);
      }
      expect(getTermPronunciations(t.code, t.title)).toContainEqual(t);
    }
    expect(getTermPronunciation('00', 'missing')).toBeUndefined();
  });

  it('teaches every existing food article and retains the four original primary terms', () => {
    expect(new Set(terms.map(t => t.id)).size).toBeLessThanOrEqual(289);
    expect(Object.values(cards).flatMap((c: any) => c.items.filter((i: any) => i.category === 'food'))).toHaveLength(49);
    for (const pref of PREFECTURES) {
      for (const item of cards[pref.code].items.filter((i: { category: string }) => i.category === 'food')) {
        expect(getTermPronunciations(pref.code, item.title).length, `${pref.code}:${item.title}`).toBeGreaterThan(0);
      }
      expect(terms.some(t => t.code === pref.code), pref.code).toBe(true);
    }
    for (const [code, title, id] of [
      ['01', '成吉思汗烤羊肉', 'term-jingisukan'],
      ['13', '月島文字燒街', 'term-monjayaki'],
      ['23', '有松鳴海絞染', 'term-arimatsu-narumi-shibori'],
      ['26', '祇園祭', 'term-gion-matsuri'],
    ]) expect(getTermPronunciation(code, title)?.id).toBe(id);
  });
  it('rejects place-name substrings and negated teaching claims', () => {
    for (const [code, title, word] of [
      ['23', '有松鳴海絞染', '海'], ['26', '福知山城', '郷土料理'],
      ['15', '布海苔蕎麥麵', '海苔'], ['30', '高野山金剛峯寺', '絵付け'], ['01', '江別市陶藝藝術中心', '海'],
      ['01', '函館元町：沿八幡坂望向海港', '筆'], ['10', '水澤烏冬', '踊り'],
      ['07', '五色沼自然探勝路', '塩'], ['20', '木曾漆器館', '塩'],
      ['12', '房總生魚味噌泥', '竹'], ['01', '佐呂別濕原中心環狀木道', '炭火'],
      ['01', 'ヲンネモトチャシ跡（溫根元砦跡）', '天守'],
      ['11', '川越城本丸御殿', '天守'], ['47', '今歸仁城跡', '天守'],
    ]) expect(getTermPronunciations(code, title).some(t => t.ja === word), `${title}:${word}`).toBe(false);
  });

  it('audits every lexical feature using original article prose and exact source URLs', () => {
    expect(Object.keys(audit).length).toBeGreaterThan(90);
    for (const t of terms as (TermPronunciation & { category?: string; matchFeature?: string; articleSource?: string })[]) {
      if (!['vocabulary', 'sight-vocabulary'].includes(t.category ?? '')) continue;
      const row = audit[t.ja];
      expect(row).toBeTruthy();
      expect(row.examples.some((e: any) => e.code === t.code && e.title === t.title && e.feature === t.matchFeature && e.articleSource === t.articleSource)).toBe(true);
      const article = t.category === 'sight-vocabulary'
        ? sights[t.code].find((a: any) => a.name === t.title)
        : cards[t.code].items.find((a: any) => a.title === t.title);
      const prose = article.description ?? article.text;
      expect(prose + (t.category === 'sight-vocabulary' || row.scope === 'body' ? '' : t.title)).toContain(t.matchFeature);
      expect(t.articleSource).toBe(article.url);
    }
    expect(getTermPronunciations('09', '日光東照宮').some(t => t.ja === '神社')).toBe(true);
    expect(getTermPronunciations('21', '莫內之池')).toHaveLength(0); // No recorded 錦鯉; no substitution.
    const sightTerms = terms.filter((t: any) => t.category === 'sight-vocabulary');
    expect(sightTerms.length).toBeGreaterThan(30);
    expect(sightTerms.length).toBeLessThan(100);
  });

});
