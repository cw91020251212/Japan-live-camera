import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PREFECTURES } from '../src/regions';
import { getLocalGuide } from '../src/local-guide-data';

const readData = (filename: string) => JSON.parse(readFileSync(new URL('../data/' + filename, import.meta.url), 'utf8'));
const allowed = new Set(['festival','season','food','craft','castle','history','people','athlete','mascot','walk']);
const publicSource = (record: {url: string; sourceLabel: string}) => {
  const link = new URL(record.url);
  expect(link.protocol).toBe('https:');
  expect(link.hostname).toContain('.');
  expect(link.username + link.password).toBe('');
  expect(record.sourceLabel.trim().length).toBeGreaterThan(1);
};

describe('published local travel guides', () => {
  it('matches all and only the 47 directory codes; an unknown code never leaks another guide', () => {
    const ids = PREFECTURES.map(p=>p.code).sort();
    expect(Object.keys(readData('local-guides.json')).sort()).toEqual(ids);
    expect(Object.keys(readData('prefecture-population.json').values).sort()).toEqual(ids);
    for (const id of ['00','48','2','__proto__','toString']) expect(getLocalGuide(id)).toBeUndefined();
  });
  it('uses a single official population baseline in persons', () => {
    const census = readData('prefecture-population.json');
    expect(census.asOf).toBe('2025-10-01');
    expect(census.unit).toBe('人');
    expect(new URL(census.sourceUrl).hostname).toBe('www.stat.go.jp');
    const values = Object.values(census.values) as number[];
    expect(values.every(n=>Number.isSafeInteger(n) && n>0)).toBe(true);
    expect(values.reduce((a,b)=>a+b,0)).toBe(122972528);
  });
  it.each(PREFECTURES)('$zh has local facts, practical access and distinct, sourced highlights', ({code}) => {
    const card = getLocalGuide(code)!;
    expect(card.code).toBe(code);
    const { checkedOn } = readData('local-guides.json')[code];
    expect(new Date(checkedOn).toISOString().slice(0,10)).toBe(checkedOn);
    expect(card.reading).toMatch(/^[ぁ-ゖー]+$/u);
    expect(card.capital).toMatch(/[市區]$/u);
    expect(card.population.persons).toBe(readData('prefecture-population.json').values[code]);
    publicSource(card.population); publicSource(card.access);
    expect(card.access.text.length).toBeGreaterThan(8);
    expect(card.items.length).toBeGreaterThanOrEqual(3);
    expect(new Set(card.items.map(i=>i.category))).toEqual(allowed);
    expect(new Set(card.items.map(i=>i.title)).size).toBe(card.items.length);
    expect(new Set(card.items.slice(0,3).map(i=>i.category)).size).toBeGreaterThanOrEqual(2);
    for (const item of card.items) {
      expect(allowed.has(item.category)).toBe(true);
      expect(item.title.trim().length).toBeGreaterThan(1);
      expect(item.text.trim().length).toBeGreaterThan(8);
      expect(item.text).not.toMatch(/待查|待補|TODO|Lorem ipsum/i);
      publicSource(item);
      if (item.extraSource) publicSource(item.extraSource);
    }
  });
});
