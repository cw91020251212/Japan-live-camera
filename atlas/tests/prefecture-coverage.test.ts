import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {PREFECTURES} from '../src/regions';
import {getPrefectureResource} from '../src/prefecture-resources';
import type {Catalog} from '../src/catalog';
const catalog:Catalog=JSON.parse(readFileSync('public/catalog.json','utf8'));
describe('actual locality viewing coverage',()=>{
  it('offers a local camera or a distinct specific published authority link in all 47 locations',()=>{
    const urls=new Set<string>();
    for(const p of PREFECTURES){
      const cam=catalog.cameras.filter(c=>!c.hidden&&c.prefectureJa===p.ja&&c.regionId===p.regionId&&Number.isFinite(c.latitude)&&Number.isFinite(c.longitude));
      const ext=getPrefectureResource(p.code);
      expect(cam.length>0||!!ext,p.zh).toBe(true);
      if(ext){expect(new URL(ext.url).protocol).toBe('https:');expect(ext.name.length).toBeGreaterThan(2);expect(ext.provider).toBeTruthy();expect(urls.has(ext.url)).toBe(false);urls.add(ext.url);}
    }
    expect(getPrefectureResource('__proto__')).toBeUndefined();
  });
});
