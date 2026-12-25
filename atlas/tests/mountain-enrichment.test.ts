// @vitest-environment node
import {existsSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {JAPAN_100_MOUNTAINS} from '../src/mountain-data';
import enrichment from '../src/mountain-enrichment.json';
import variantWidths from '../src/mountain-photo-variant-widths.json';
import {renderMountainEnrichmentMarkup,renderMountainPhotoGallery} from '../src/mountain-enrichment-view';

type Research={
  description:string;
  routes:{name:string;trailhead:string;feature:string;sourceUrl:string;sourceTitle:string}[];
  huts:{name:string;route:string;feature:string;sourceUrl:string;sourceTitle:string}[];
  highlights:{text:string;sourceUrl:string;sourceTitle:string}[];
  visitorStats:null|{period:string;count:number;metric:string;sourceUrl:string;sourceTitle:string};
  sources:{title:string;url:string}[];
  photos:{src:string;caption:string;author:string;originalTitle:string;sourceUrl:string;license:string;licenseUrl:string;modification:string}[];
};
const records=enrichment as Record<string,Research>;

describe('日本百名山實用介紹與相片畫廊',()=>{
  it('100 座山均有來源支持的介紹、路線資料和可追溯相片授權',()=>{
    expect(Object.keys(records)).toHaveLength(100);
    expect(JAPAN_100_MOUNTAINS).toHaveLength(100);
    expect(Object.values(records).flatMap(item=>item.photos)).toHaveLength(198);
    expect(Object.keys(variantWidths)).toHaveLength(198);
    for(const mountain of JAPAN_100_MOUNTAINS){
      const item=records[mountain.id];
      expect(item,`${mountain.id} ${mountain.name}`).toBeTruthy();
      expect(item.description.length,`${mountain.id} description`).toBeGreaterThan(100);
      expect(item.routes.length,`${mountain.id} routes`).toBeGreaterThan(0);
      expect(item.sources.length,`${mountain.id} sources`).toBeGreaterThanOrEqual(2);
      expect(item.photos.length,`${mountain.id} photos`).toBeGreaterThan(0);
      for(const photo of item.photos){
        expect((variantWidths as Record<string,number[]>)[photo.src.split('/').pop()!]?.length).toBeGreaterThan(0);
        expect(photo.src).toMatch(/^photos\/mountains\/research\/m\d{3}-\d{2}\.webp$/);
        expect(existsSync(new URL(`../public/${photo.src}`,import.meta.url)),`${mountain.id} photo`).toBe(true);
        expect(photo.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
        expect(photo.author.trim()).not.toBe('');
        expect(photo.license).toMatch(/CC BY|Public domain|CC0/);
      }
    }
  });

  it('把路線、山屋、亮點、登山統計與來源連結呈現在詳情內容',()=>{
    const html=renderMountainEnrichmentMarkup({
      description:'山體以火山地形和稀有植物著稱。',
      routes:[{name:'主稜線',trailhead:'北麓登山口',feature:'沿稜線登頂',sourceUrl:'https://example.jp/route',sourceTitle:'官方路線圖'}],
      huts:[{name:'山頂小屋',route:'主稜線',feature:'位於山頂下方',sourceUrl:'https://example.jp/hut',sourceTitle:'小屋資訊'}],
      highlights:[{text:'山腹可見火山熔岩地形。',sourceUrl:'https://example.jp/fact',sourceTitle:'國立公園資料'}],
      visitorStats:{period:'2024 年',count:204316,metric:'入山計數',sourceUrl:'https://example.jp/count',sourceTitle:'年度統計'},
      sources:[{title:'官方資料',url:'https://example.jp/source'}],
    });
    for(const text of ['山體以火山地形和稀有植物著稱。','北麓登山口','山頂小屋','204,316','官方資料','出發前請查管理單位最新公告']) expect(html).toContain(text);
    expect(html).toContain('target="_blank" rel="noopener noreferrer"');
  });

  it('documents Fujisan component assets, closed-season risk and visitor resources',()=>{
    const fuji=records.m072;
    const text=fuji.highlights.map(item=>item.text).join(' ');
    expect(text).toContain('25處構成資產');
    expect(text).toContain('富士山本宮淺間大社');
    expect(text).toContain('出口池');
    expect(text).toContain('三保松原');
    const offSeason=fuji.highlights.find(item=>item.sourceUrl==='https://www.fujisan-climb.jp/en/off-season/');
    expect(offSeason?.text).toContain('2026年12月25日');
    expect(offSeason?.text).toContain('五合目');
    expect(offSeason?.text).toContain('危險');
    expect(fuji.sources.map(item=>item.url)).toEqual(expect.arrayContaining([
      'https://whc.unesco.org/en/list/1418/maps/',
      'https://www.youtube.com/watch?v=KVdNsX5aBXo',
      'https://www.japan.travel/en/fuji-guide/views-of-fuji/',
    ]));
  });

  it('dates volcanic alert levels separately from older trail and road notices',()=>{
    const aso=records.m097;
    const asoWarning=aso.highlights.find(item=>item.sourceUrl==='https://www.data.jma.go.jp/vois/data/report/volinfo/VK20261225160000_503.html');
    expect(asoWarning?.text).toContain('2026年12月25日16:00');
    expect(asoWarning?.text).toContain('Level 2');
    expect(asoWarning?.text).toContain('1公里');
    const asoTrails=aso.highlights.find(item=>item.sourceUrl==='https://www.pref.kumamoto.jp/site/kenhoku/271310.html');
    expect(asoTrails?.text).toContain('2026年9月2日');
    expect(asoTrails?.text).toContain('不能視作');

    const kirishima=records.m098;
    const shinmoedake=kirishima.highlights.find(item=>item.sourceUrl==='https://www.data.jma.go.jp/vois/data/report/volinfo/VK20261225160000_551.html');
    expect(shinmoedake?.text).toContain('2026年12月25日16:00');
    expect(shinmoedake?.text).toContain('Level 2');
    expect(shinmoedake?.text).toContain('2公里');
    const sulfur=kirishima.highlights.find(item=>item.sourceUrl==='https://www.data.jma.go.jp/vois/data/tokyo/STOCK/activity_info/552.html');
    expect(sulfur?.text).toContain('Level 1');
    expect(sulfur?.text).toContain('100米');
    expect(kirishima.highlights.map(item=>item.text).join(' ')).toContain('2026年12月24日');
    expect(kirishima.highlights.map(item=>item.text).join(' ')).toContain('2026年10月7日');
  });

  it('把研究文字安全編碼，並拒絕非 HTTPS 的外部來源連結',()=>{
    const html=renderMountainEnrichmentMarkup({
      description:'<script>alert(1)</script>',
      routes:[{name:'路線',trailhead:'起點',feature:'特色',sourceUrl:'javascript:alert(1)',sourceTitle:'外部來源'}],
      huts:[],highlights:[],visitorStats:null,sources:[],
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain('外部來源');
  });

  it('相片畫廊顯示每張實景相片和作者、來源、授權',()=>{
    const html=renderMountainPhotoGallery('測試山',[{
      src:'photos/mountains/research/m001-01.webp',alt:'山景',caption:'從山脊望向山頂',author:'攝影者',originalTitle:'Mountain view',sourceUrl:'https://commons.wikimedia.org/wiki/File:Mountain_view.jpg',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',modification:'縮細並轉為 WebP',
    }],'/atlas/');
    for(const text of ['測試山實景照片','從山脊望向山頂','攝影者','Mountain view','CC BY-SA 4.0','縮細並轉為 WebP']) expect(html).toContain(text);
    expect(html).toContain('/atlas/photos/mountains/research/m001-01.webp');
    expect(html).toContain('<picture>');
    expect(html).toContain('type="image/avif"');
    expect(html).toContain('type="image/webp"');
    expect(html).toContain('srcset=');
    for(const width of [480,768,1200]) expect(html).toContain(`${width}w`);
    expect(html).toContain('/atlas/photos/mountains/research/variants/m001-01-480.jpg');
    expect(html).toContain('sizes="(max-width: 500px) calc(100vw - 50px), (max-width: 760px) calc((100vw - 78px)/2), 305px"');
    expect(html).toContain('href="/atlas/photos/mountains/research/m001-01.webp"');
    expect(html).toContain('alt="山景"');
    expect(html).toContain('CC BY-SA 4.0');
    expect(html).toContain('target="_blank" rel="noopener noreferrer"');
  });
});
