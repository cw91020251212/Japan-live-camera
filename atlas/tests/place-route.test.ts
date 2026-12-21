// @vitest-environment jsdom
import {describe,it,expect,beforeEach} from 'vitest';
import {PREFECTURES,prefectureByCode} from '../src/regions';
import {resolveAtlasRoute} from '../src/place-route';
import {lastMap,rememberMap,rememberedCameraKey,setMemoryEnabled} from '../src/memory';

const route=(url:string)=>{const x=new URL(url,'https://atlas.example');return resolveAtlasRoute(x.pathname,x.searchParams);};

describe('47 prefecture detail pages',()=>{
  it('keeps every prefecture detail page and map available',()=>{
    expect(PREFECTURES.map(p=>p.code)).toEqual(Array.from({length:47},(_,i)=>String(i+1).padStart(2,'0')));
    for(const p of PREFECTURES){
      expect(route(`/places/${p.code}?area=kanto#places`)).toEqual({kind:'place',pref:p});
      expect(route(`/map/${p.regionId}?pref=${p.code}&camera=example`)).toEqual({kind:'map',region:p.regionId,pref:p});
      expect(route(`/prefecture-map?pref=${p.code}&area=kanto&find=東京`)).toEqual({kind:'prefecture-map',pref:p});
    }
    expect(route('/phrasebook/?source=menu')).toEqual({kind:'phrasebook'});
    expect(route('/history/')).toEqual({kind:'history'});
    expect(route('/onsen/')).toEqual({kind:'onsen'});
    expect(route('/onsen?pref=47&tab=baths')).toEqual({kind:'onsen'});
    expect(prefectureByCode('13')?.zh).toBe('東京都');
    expect(prefectureByCode('20')?.zh).toBe('長野縣');
    expect(prefectureByCode('47')?.zh).toBe('沖繩縣');
  });
  it('rejects bad links rather than silently showing unrelated cameras',()=>{
    for(const path of ['/places','/places/0','/places/13/extra','/places/48','/map/kanto?pref=47','/map/all?pref=13','/map/kanto?pref=','/map/absent','/phrasebook/extra','/onsen/extra','/random'])expect(route(path)).toEqual({kind:'missing'});
    expect(route('/map/all?q=東京')).toEqual({kind:'map',region:'all'});
    expect(route('/map/kyushu')).toEqual({kind:'map',region:'kyushu'});
    expect(route('/?area=north#regions')).toEqual({kind:'home'});
  });
  it('opens the national prefecture atlas only without a requested code and rejects unsafe or unknown codes',()=>{
    expect(route('/prefecture-map')).toEqual({kind:'prefecture-map'});
    expect(route('/prefecture-map/?area=invalid&camera=discard')).toEqual({kind:'prefecture-map'});
    for(const code of ['','0','1','00','48','023','23x','<script>','https://example.jp']){
      expect(route(`/prefecture-map?pref=${encodeURIComponent(code)}`)).toEqual({kind:'missing'});
    }
    expect(route('/prefecture-map/23')).toEqual({kind:'missing'});
  });
});

describe('safe prefecture resume',()=>{
  beforeEach(()=>localStorage.clear());
  it('records a validated local code without retaining full upstream camera titles',()=>{
    const camera='公開鏡頭 https://example.test/private-looking-title';
    rememberMap('chubu',camera,'20');
    expect(lastMap()).toEqual({region:'chubu',cameraId:rememberedCameraKey(camera),prefCode:'20'});
    expect(localStorage.getItem('machi-atlas.preferences.v1')).not.toContain(camera);
    rememberMap('kanto',null,'47');expect(lastMap()).toEqual({region:'kanto',cameraId:null});
    rememberMap('all',null);expect(lastMap()).toEqual({region:'all',cameraId:null});
  });
  it('does not track the prefecture when local memory is disabled',()=>{
    setMemoryEnabled(false);rememberMap('chubu',null,'20');expect(lastMap()).toBeNull();
  });
});
