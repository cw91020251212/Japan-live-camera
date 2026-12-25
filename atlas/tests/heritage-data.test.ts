// @vitest-environment jsdom
import {describe,it,expect,beforeEach} from 'vitest';
import {HERITAGE_DATA,normalizeHeritageData,heritageSitesForPrefecture,filterHeritageSites,heritageCountyHref,heritageMapHref} from '../src/heritage-data';
import {createHeritageDetails,attachPrefectureHeritage} from '../src/heritage-details';
import {prefectureByCode} from '../src/regions';

import {fixture} from './fixtures/heritage';

beforeEach(()=>{document.body.innerHTML='';history.replaceState({},'','/heritage/');});
describe('verified heritage membership and listing metadata',()=>{
  it('retains multiple county components without inferring neighbouring prefectures',()=>{
    const data=normalizeHeritageData(fixture);
    expect(data.sites).toHaveLength(3);
    expect(heritageSitesForPrefecture(data,'19').map(s=>s.id)).toEqual(['1418']);
    expect(heritageSitesForPrefecture(data,'22').map(s=>s.id)).toEqual(['1418']);
    expect(heritageSitesForPrefecture(data,'20')).toEqual([]);
    expect(heritageCountyHref(data.sites[1],'22')).toBe('/places/22/#world-heritage-1418');
    expect(heritageMapHref(data.sites[1],'22')).toBe('/heritage/?site=1418&pref=22');
  });
  it('lists Shirakami-Sanchi in both prefectures from its one UNESCO representative point',()=>{
    const site=HERITAGE_DATA.sites.find(item=>item.id==='663')!;
    expect(site.places).toHaveLength(1);
    expect(site.places[0]).toMatchObject({code:'02',alsoCodes:['05'],lat:40.4525,lon:140.1155555556});
    for(const code of ['02','05']){
      expect(heritageSitesForPrefecture(HERITAGE_DATA,code)).toContain(site);
      expect(filterHeritageSites(HERITAGE_DATA,'natural',code,'early')).toContain(site);
      const countyDetail=createHeritageDetails(site,code,true);
      expect(countyDetail.querySelector('.wh-place-links li')?.textContent).toContain('青森縣／秋田縣');
      expect(countyDetail.querySelector('.wh-place-links a[href^="/heritage/?site=663"]')?.getAttribute('href')).toBe(`/heritage/?site=663&pref=${code}`);
    }
  });
  it('deep-links each named component when one site has multiple components in the same county',()=>{
    const site={...fixture.sites[1],places:[...fixture.sites[1].places,{code:'22',label:'second Shizuoka component',lat:35.1,lon:138.6}]};
    expect(heritageMapHref(site,'22',site.places[2])).toBe('/heritage/?site=1418&pref=22&place=2');
    expect(Array.from(createHeritageDetails(site,'22',true).querySelectorAll('a'),link=>link.getAttribute('href'))).toContain('/heritage/?site=1418&pref=22&place=2');
  });
  it('rejects malformed sites and coordinates without inventing replacements',()=>{
    expect(normalizeHeritageData({sites:[{...fixture.sites[0],places:[{code:'99',label:'fake',lat:30,lon:130}]}]}).sites).toEqual([]);
    for(const patch of [{id:'fake'},{year:1200},{url:'javascript:alert(1)'},{places:[{code:'19',label:'fake',lat:NaN,lon:130}]}]) {
      expect(normalizeHeritageData({sites:[{...fixture.sites[0],...patch}]}).sites).toEqual([]);
    }
    expect(normalizeHeritageData(null)).toEqual({asOf:'',sites:[]});
  });
  it('filters types/county and sorts the first listing year in both directions',()=>{
    expect(filterHeritageSites(fixture,'all','','early').map(s=>s.id)).toEqual(['661','668','1418']);
    expect(filterHeritageSites(fixture,'all','','late').map(s=>s.id)).toEqual(['1418','661','668']);
    expect(filterHeritageSites(fixture,'natural','','early').map(s=>s.id)).toEqual(['668']);
    expect(filterHeritageSites(fixture,'cultural','22','early').map(s=>s.id)).toEqual(['1418']);
  });
  it('shows listing year, extensions, criteria and plain rationale separately',()=>{
    const detail=createHeritageDetails(fixture.sites[2]);
    expect(detail.textContent).toContain('列入年份：1993');
    expect(detail.textContent).toContain('擴展年份：2000');
    expect(detail.textContent).toContain('列入標準：(i)、(iv)');
    expect(detail.textContent).toContain('測試木造城郭。');
  });
  it('makes every real component a direct detail link, including pilot UNESCO components',()=>{
    const locations=HERITAGE_DATA.sites.flatMap(site=>site.places.map(place=>({site,place})));
    expect(HERITAGE_DATA.sites).toHaveLength(27);
    expect(locations).toHaveLength(139);
    for(const site of HERITAGE_DATA.sites){
      const detail=createHeritageDetails(site);
      const rows=Array.from(detail.querySelectorAll('.wh-place-links li'));
      expect(rows).toHaveLength(site.places.length);
      rows.forEach((row,index)=>{
        const link=row.querySelector<HTMLAnchorElement>(':scope > a');
        expect(link?.textContent).toContain(site.places[index].label);
        expect(link?.href).toMatch(new RegExp(`(?:site=${site.id}|world-heritage-${site.id})`));
      });
    }
    const ancientKyoto=HERITAGE_DATA.sites.find(site=>site.id==='688')!;
    expect(ancientKyoto.places).toHaveLength(17);
    expect(ancientKyoto.places.map(place=>place.label)).toEqual([
      '賀茂別雷神社（上賀茂神社）','賀茂御祖神社（下鴨神社）','教王護国寺（東寺）','醍醐寺','仁和寺',
      '平等院','宇治上神社','高山寺','西芳寺（苔寺）','天龍寺','慈照寺（銀閣寺）','龍安寺',
      '本願寺（西本願寺）','二条城','清水寺','延曆寺','鹿苑寺（金閣寺）'
    ]);
    expect(ancientKyoto.places.every(place=>place.code==='26'||place.label==='延曆寺')).toBe(true);
    const yakushima=HERITAGE_DATA.sites.find(site=>site.id==='662')!;
    expect(yakushima.places[0].label).toContain('屋久島');
  });
  it('contains all 19 UNESCO component parts of Asuka-Fujiwara with verified metadata',()=>{
    const asuka=HERITAGE_DATA.sites.find(site=>site.id==='1757')!;
    expect(asuka.places).toHaveLength(19);
    expect(asuka.places.map(place=>place.unescoComponentId)).toEqual(
      Array.from({length:19},(_,index)=>`1757-${String(index+1).padStart(3,'0')}`)
    );
    expect(asuka.places.every(place=>place.code==='29'&&place.officialName&&place.label&&place.labelHans
      &&place.description&&place.description.length>=20&&place.mapUrl?.startsWith('https://www.google.com/maps/search/')
      &&place.sourceUrl==='https://whc.unesco.org/en/list/1757/maps/')).toBe(true);
    expect(asuka.places.filter(place=>place.photo).map(place=>place.unescoComponentId)).toEqual(['1757-001']);
    expect(asuka.places.filter(place=>place.imageRights?.status==='not-used')).toHaveLength(18);
    expect(asuka.places[1]).toMatchObject({lat:34.4741666667,lon:135.8186111111,label:'飛鳥水池庭園遺址',labelHans:'飞鸟水池庭园遗址'});
  });
  it('gives every Fuji World Heritage component its own explanation and verified photo coverage where available',()=>{
    const fuji=HERITAGE_DATA.sites.find(site=>site.id==='1418')!;
    expect(fuji.places).toHaveLength(25);
    expect(fuji.places.every(place=>place.description?.length&&place.description.length>=30)).toBe(true);
    expect(fuji.places.filter(place=>place.photo).length).toBe(21);
    const detail=createHeritageDetails(fuji);
    expect(detail.querySelectorAll('.wh-place-links > li > a')).toHaveLength(25);
    expect(detail.querySelectorAll('.wh-place-description')).toHaveLength(0);
    expect(detail.textContent).toContain('御師住宅');
    expect(detail.textContent).toContain('忍野八海');
  });
  it('shows the selected component explanation above the compact component links',()=>{
    const fuji=HERITAGE_DATA.sites.find(site=>site.id==='1418')!,place=fuji.places.find(item=>item.label.startsWith('忍野八海：'))!;
    const detail=createHeritageDetails(fuji,undefined,false,place);
    expect(detail.querySelector('.wh-selected-place-description')?.textContent).toBe(place.description);
    expect(detail.querySelectorAll('.wh-place-links .wh-place-description')).toHaveLength(0);
    expect(detail.querySelectorAll('.wh-place-links .wh-place-coordinates')).toHaveLength(0);
  });
  it('shows matched county entries by default and makes reciprocal links exact',()=>{
    document.body.innerHTML='<main><article class="pf-page"><header class="pf-hero"><nav class="pf-shortcuts"></nav></header><div class="lg-local-guide">Existing mascot</div></article></main>';
    const root=document.querySelector('main')!;
    history.replaceState({},'','/places/22/#world-heritage-1418');
    attachPrefectureHeritage(root,prefectureByCode('22')!,fixture);
    const entry=root.querySelector<HTMLElement>('#world-heritage-1418')!;
    expect(entry.closest('details,[hidden]')).toBeNull();
    expect(entry.textContent).toContain('三保松原');expect(entry.textContent).not.toContain('河口湖');
    expect(Array.from(entry.querySelectorAll('a'),link=>link.getAttribute('href'))).toContain('/heritage/?site=1418&pref=22');
    expect(document.activeElement).toBe(entry);
    expect(root.querySelector('.lg-local-guide')?.textContent).toBe('Existing mascot');
    attachPrefectureHeritage(root,prefectureByCode('20')!,fixture);
    expect(root.querySelector('.wh-county')).toBeNull();expect(root.querySelector('.wh-county-shortcut')).toBeNull();
  });
  it('renders only the selected property photo with local base and credit; never adds county duplicates',()=>{
    const photo={url:'/photos/heritage-test.webp',caption:'Selected heritage',alt:'Selected monument',author:'Photographer',license:'CC BY 4.0',sourceUrl:'https://commons.wikimedia.org/wiki/File:Test',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',width:1200,height:800,creditUrl:'https://photo53.com/',creditLine:'Required full title and author',attributionNote:'完整縮小，未裁切。'};
    const site={...fixture.sites[1],photo};
    const detail=createHeritageDetails(site);
    expect(detail.querySelector('img')?.getAttribute('src')).toBe(import.meta.env.BASE_URL+'photos/heritage-test.webp');
    expect(detail.querySelector('img')?.alt).toBe('Selected monument');
    expect(detail.querySelector('figcaption')?.textContent).toContain('CC BY 4.0');
    expect(detail.querySelector('figcaption')?.textContent).toContain('Required full title and author');
    expect(detail.querySelector('a[href="https://photo53.com/"]')?.textContent).toBe('Required full title and author');
    expect(detail.querySelector('figcaption')?.textContent).toContain('完整縮小，未裁切。');
    expect(createHeritageDetails(fixture.sites[0]).querySelector('img')).toBeNull();
    expect(createHeritageDetails(site,'22',true).querySelector('img')).toBeNull();
    expect(createHeritageDetails({...site,photo:{...photo,url:'/photos/../secret'}}).querySelector('img')).toBeNull();
  });
});
