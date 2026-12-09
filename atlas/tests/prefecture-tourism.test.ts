import {describe, expect, it} from 'vitest';
import {readFileSync} from 'node:fs';
import {PREFECTURES} from '../src/regions';
import {getLocalTourism} from '../src/prefecture-tourism';
import {getPrefectureProfile} from '../src/prefecture-profiles';
import {getPrefectureSights} from '../src/prefecture-sights';

describe('prefecture visitor portals', () => {
  it('matches every prefecture to a separate local visitor site and a recorded verification', () => {
    const evidence = JSON.parse(readFileSync(new URL('../docs/prefecture-tourism-sources.json', import.meta.url), 'utf8'));
    expect(Object.keys(evidence).sort()).toEqual(PREFECTURES.map(p=>p.code));
    const distinct = new Set<string>();
    for (const p of PREFECTURES) {
      const site=getLocalTourism(p.code)!;
      expect(site,p.zh).toBeDefined();
      const u=new URL(site.url);
      expect(u.protocol).toBe('https:');
      expect(u.username+u.password).toBe('');
      expect(['www.japan.travel','japan.travel']).not.toContain(u.hostname);
      expect(['zh-Hant','ja','en']).toContain(site.language);
      expect([getPrefectureProfile(p.code).sourceUrl,...getPrefectureSights(p.code).map(s=>s.url)]).not.toContain(site.url);
      expect(evidence[p.code]).toMatchObject({prefecture:p.zh,url:site.url,language:site.language});
      expect(evidence[p.code].title.length).toBeGreaterThan(2);
      expect(evidence[p.code].sourceUrl).toMatch(/^https:\/\//);
      distinct.add(u.hostname);
    }
    expect(distinct.size).toBe(47);
  });
  it('never substitutes another prefecture for an unknown code',()=>{
    for(const key of ['00','48','1','','constructor','__proto__']) expect(getLocalTourism(key)).toBeUndefined();
  });
});
