import {describe,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
vi.mock('../data/mascot-directory.json?raw',()=>({default:'{"asOf":"2026-12-10","items":[]}'}));
import {MASCOT_ENTRIES,buildMascotEntries,filterMascots,normalizeMascotQuery,mascotArticleHref,reusableMascotPhoto,type MascotDirectoryData} from '../src/mascot-directory';
import type {GuideCard} from '../src/local-guide-data';
import {PREFECTURES} from '../src/regions';
import {travelAnchor} from '../src/travel-anchor';
const guides:Record<string,GuideCard>=JSON.parse(readFileSync('data/local-guides.json','utf8'));
const city:MascotDirectoryData={asOf:'2026-12-10',items:[{id:'city-funassyi',name:'ふなっしー',kana:'ふなっしー',aliases:['Funassyi','船梨精','船梨精灵'],code:'12',locality:'船橋市',scope:'municipality',summary:'船橋市非公認角色。',sourceUrl:'https://funassyiland.jp/',sourceLabel:'ふなっしー公式サイト'},{id:'city-hikonyan',name:'ひこにゃん',aliases:['Hikonyan','彦根猫','彥根貓'],code:'25',locality:'彦根市',scope:'municipality',sourceUrl:'https://hikone-hikonyan.jp/'}]};
describe('independent mascot directory data',()=>{
  it('retains 47 exact native county articles, not an invented exhaustive national character count',()=>{
    expect(MASCOT_ENTRIES).toHaveLength(47);
    for(const pref of PREFECTURES){const item=guides[pref.code].items.find(i=>i.category==='mascot')!;const entry=MASCOT_ENTRIES.find(i=>i.code===pref.code)!;
      expect(entry.articleTitle).toBe(item.title);expect(entry.sourceUrl).toBe(item.url);
      expect(mascotArticleHref(entry)).toBe(`${import.meta.env.BASE_URL}places/${pref.code}/#${travelAnchor('guide',item.title)}`);
    }
  });
  it.each([['とふっち','03'],['こくっち','03'],['おもっち','03'],['うにっち','03'],['さとりゅう','18'],['すぽりゅう','18'],['はなりゅう','18'],['たべりゅう','18'],['キャッフィー','25'],['チャッフィー','25'],['さいたまっち','11'],['コバトン','11'],['壺にゃん','41'],['壶侍','41'],['ひぃくん','45'],['むぅちゃん','45'],['かぁくん','45'],['熊本熊','43'],['くまもん','43'],['ｸﾏﾓﾝ','43'],['Kumamōn','43'],['KU MA MON','43'],['酷MA萌','43'],['沖绳','47'],['鹿児島','46'],['静冈','22'],['Saitama','11'],['Saitamacchi','11'],['Tsubonyan','41']])('finds %s in exact county %s',(q,code)=>expect(filterMascots(MASCOT_ENTRIES,q).some(e=>e.code===code)).toBe(true));
  it('normalizes kana width, kana scripts, spaces, case and accent without dropping Japanese voiced sounds',()=>{
    expect(normalizeMascotQuery(' ＫＵＭＡＭŌＮ ')).toBe('kumamon');
    expect(normalizeMascotQuery('ｺﾊﾞﾄﾝ')).toBe(normalizeMascotQuery('こばとん'));
    expect(normalizeMascotQuery('か')).not.toBe(normalizeMascotQuery('が'));
  });
  it('adds municipality characters without falsely equating them with county mascot articles',()=>{
    const entries=buildMascotEntries(guides,city);expect(entries).toHaveLength(49);
    const result=filterMascots(entries,'彦根猫');expect(result).toHaveLength(1);expect(result[0].locality).toBe('彦根市');expect(result[0].code).toBe('25');expect(mascotArticleHref(result[0])).toBeUndefined();
    expect(filterMascots(entries,'船橋')).toHaveLength(1);expect(filterMascots(entries,'ふなっしー','25')).toHaveLength(0);
    expect(filterMascots(entries,'','12','municipality')[0].name).toBe('ふなっしー');
  });
  it('merges exact same prefectural character aliases but never same-county municipality lookalikes',()=>{
    const entries=buildMascotEntries(guides,{asOf:'',items:[{id:'kuma-alias',name:'くまモン',aliases:['Kuma Bear'],code:'43',locality:'熊本縣',scope:'prefecture',sourceUrl:'https://kumamon.land/'},{id:'city-kuma',name:'くまモン',code:'43',locality:'熊本市',scope:'municipality',sourceUrl:'https://example.test/city'}]});
    expect(entries).toHaveLength(48);expect(filterMascots(entries,'Kuma Bear')[0].articleTitle).toBeTruthy();
    expect(entries.find(e=>e.id==='city-kuma')?.articleTitle).toBeUndefined();
  });
  it('ranks exact before prefix before substring and keeps equal-ranked order stable',()=>{
    const entries=buildMascotEntries({}, {asOf:'',items:['xKuma','Kumamoto','Kuma','Kuma'].map((name,i)=>({id:String(i),name,code:'43',locality:'熊本市',scope:'municipality',sourceUrl:'https://example.test/'+i}))});
    expect(filterMascots(entries,'Kuma').map(e=>e.id)).toEqual(['2','3','1','0']);
  });
  it('rejects invalid scopes, counties, duplicate IDs and script URLs',()=>{
    const entry=city.items[0];expect(buildMascotEntries({}, {asOf:'',items:[entry,entry,{...entry,id:'bad',code:'48'},{...entry,id:'script',sourceUrl:'javascript:alert(1)'},{...entry,id:'scope',scope:'other' as any}]})).toHaveLength(1);
  });
  it('rejects editorial or rights-unproven images, not merely a directory image URL',()=>{
    expect(reusableMascotPhoto(undefined)).toBe(false);
    expect(reusableMascotPhoto({url:'/photos/mascot-index-a.jpg',alt:'a',caption:'a',author:'a',license:'Editorial quotation',licenseUrl:'https://example.test/license',sourceUrl:'https://example.test/a',width:800,height:600})).toBe(false);
    expect(buildMascotEntries({}, {asOf:'',items:[{...city.items[0],imageUrl:'https://example.test/thumbnail.jpg'}]})[0].photo).toBeUndefined();
  });
});
