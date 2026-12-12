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
  it('has one precise, sourced official area value for each prefecture', () => {
    const area = readData('prefecture-area.json');
    const ids = PREFECTURES.map(pref => pref.code).sort();
    expect(Object.keys(area.values).sort()).toEqual(ids);
    expect(area.asOf).toBe('2026-07-01');
    expect(area.unit).toBe('平方公里');
    expect(area.sourceName).toContain('國土地理院');
    expect(area.sourceUrl).toBe('https://www.gsi.go.jp/KOKUJYOHO/MENCHO/backnumber/GSI-menseki20260701.pdf');
    const values = Object.values(area.values) as number[];
    expect(values.every(value => Number.isFinite(value) && value > 0 && Math.abs(Math.round(value * 100) - value * 100) < 1e-7)).toBe(true);
    expect(area.referenceCodes.sort()).toEqual(['04','06','11','12','13','15','16','19','20','21','22','23','24','25','33','37','40','43','44','45','46']);
    for (const pref of PREFECTURES) {
      const guide = getLocalGuide(pref.code)!;
      expect(guide.area.squareKilometers).toBe(area.values[pref.code]);
      expect(guide.area.asOf).toBe(area.asOf);
      expect(guide.area.url).toBe(area.sourceUrl);
      expect(guide.area.isReferenceValue).toBe(area.referenceCodes.includes(pref.code));
      publicSource(guide.area);
    }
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

describe('Okinawa Yonaguni highlights', () => {
  it('includes the western cape, Dr. Coto filming set and underwater city lore with sources', () => {
    const items = getLocalGuide('47')!.items;
    const cape = items.find(item => item.title === '與那國島最西端・西崎')!;
    const clinic = items.find(item => item.title === '《Dr.コトー診療所》開放拍攝片場')!;
    const underwater = items.find(item => item.title.includes('海底城'))!;
    expect(cape.text).toContain('111公里');
    expect(cape.text).toContain('台灣山脈');
    expect(cape.url).toBe('https://welcome-yonaguni.jp/guide/426/');
    expect(clinic.text).toContain('入內參觀');
    expect(clinic.url).toBe('https://welcome-yonaguni.jp/guide/458/');
    expect(underwater.text).toContain('潛水');
    expect(underwater.text).toContain('傳說');
    expect(underwater.url).toBe('https://welcome-yonaguni.jp/guide/1318/');
    expect(underwater.extraSource?.url).toContain('nationalgeographic.com');
  });
});
