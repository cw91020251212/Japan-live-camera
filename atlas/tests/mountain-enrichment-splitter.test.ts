import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach,describe,expect,it} from 'vitest';
import {splitMountainEnrichment} from '../scripts/split-mountain-enrichment';

const temp=mkdtempSync(join(tmpdir(),'atlas-mountain-split-'));
afterEach(()=>rmSync(temp,{recursive:true,force:true}));

describe('mountain enrichment static slices',()=>{
  it('writes a deterministic full record per mountain without dropping researched fields',()=>{
    const source={
      m001:{description:'完整介紹',routes:[{name:'路線'}],huts:[{name:'山屋'}],highlights:[{text:'亮點'}],visitorStats:null,sources:[{title:'來源'}],photos:[{src:'photos/mountains/research/m001-01.webp',license:'Public domain',licenseUrl:''}]},
      m100:{description:'另一座山',routes:[],huts:[],highlights:[],visitorStats:null,sources:[],photos:[]},
    };
    const output=join(temp,'mountain-enrichment');
    const result=splitMountainEnrichment(source,output);
    expect(result).toEqual({mountains:2,files:['m001.json','m100.json']});
    expect(readdirSync(output).sort()).toEqual(['m001.json','m100.json']);
    expect(JSON.parse(readFileSync(join(output,'m001.json'),'utf8'))).toEqual(source.m001);
    expect(readFileSync(join(output,'m001.json'),'utf8')).toBe(JSON.stringify(source.m001,null,2)+'\n');
  });

  it('rejects unsafe mountain IDs rather than creating arbitrary file paths',()=>{
    expect(()=>splitMountainEnrichment({'../m001':{photos:[]}},join(temp,'unsafe'))).toThrow(/invalid mountain id/i);
  });
});
