import { describe, expect, it, vi } from 'vitest';

vi.mock('../data/pronunciation-terms.json?raw', () => {
  const generic = { code: '01', title: '札幌味噌拉麵', id: 'term-ramen', ja: 'ラーメン', kana: 'らーめん', source: 'https://example.jp/ramen' };
  const regional = { ...generic, id: 'term-sapporo-miso-ramen', ja: '札幌味噌ラーメン', kana: 'さっぽろみそらーめん' };
  return { default: JSON.stringify([
    generic, regional, generic,
    { ...generic, code: '13', title: '東京拉麵', id: 'term-tokyo-ramen' },
    { ...generic, id: 'pref-01' },
    { ...generic, id: 'term-../bad' },
    { ...generic, id: 'term-empty', kana: '' },
    { ...generic, id: 'term-bad-code', code: '48' },
  ]) };
});
import { getTermPronunciation, getTermPronunciations } from '../src/pronunciation-terms';

describe('plural exact county:title pronunciation lookup', () => {
  it('returns all distinct valid samples in editorial order, without losing the generic sample', () => {
    expect(getTermPronunciations('01', '札幌味噌拉麵').map(term => term.id)).toEqual(['term-ramen', 'term-sapporo-miso-ramen']);
    expect(getTermPronunciation('01', '札幌味噌拉麵')?.id).toBe('term-ramen');
    expect(getTermPronunciations('13', '東京拉麵').map(term => term.id)).toEqual(['term-tokyo-ramen']);
  });
  it('never matches the wrong county, a partial title, a renamed title or arbitrary Chinese text', () => {
    for (const [code, title] of [['13', '札幌味噌拉麵'], ['01', '札幌'], ['01', '札幌味噌拉麵 '], ['1', '札幌味噌拉麵'], ['48', '札幌味噌拉麵'], ['01', '中文介紹文字']]) {
      expect(getTermPronunciations(code, title)).toEqual([]);
      expect(getTermPronunciation(code, title)).toBeUndefined();
    }
  });
});
