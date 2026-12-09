import {describe,it,expect} from 'vitest';
import {backToDirectory,backToPlace,directoryContext,prefectureAtlasHref} from '../src/directory-context';
import {prefectureByCode} from '../src/regions';
const p=prefectureByCode('47')!;
describe('cross-chapter bookmark round trip',()=>{
  it('retains the originating chapter and term, not a camera ID or tracking parameters',()=>{
    const ctx=new URLSearchParams({area:'kanto',find:'沖繩',camera:'private',token:'discard'});
    const mapQuery=new URLSearchParams({pref:'47'});directoryContext(ctx).forEach((v,k)=>mapQuery.set(k,v));
    const place=new URL(backToPlace(p,mapQuery),'https://atlas.example');
    expect(place.pathname).toBe('/places/47');expect(place.searchParams.get('area')).toBe('kanto');
    expect(place.searchParams.get('camera')).toBeNull();expect(place.searchParams.get('token')).toBeNull();
    const back=new URL(backToDirectory(p,place.searchParams),'https://atlas.example');
    expect(back.searchParams.get('find')).toBe('沖繩');expect(back.searchParams.get('area')).toBe('kanto');expect(back.hash).toBe('#regions');
  });
  it('defaults to the real geographic chapter for a clean or invalid link',()=>{
    expect(backToDirectory(p,new URLSearchParams('area=else'))).toBe('/?area=kyushu#regions');
    expect(backToPlace(p,new URLSearchParams('bad=value'))).toBe('/places/47');
  });
  it('creates a national map link without pref and a requested map link with pref',()=>{
    const params=new URLSearchParams({area:'kanto',find:' 沖繩 & 橋 ',pref:'23',camera:'private',token:'discard'});
    const national=new URL(prefectureAtlasHref(undefined,params),'https://atlas.example');
    expect(national.pathname).toBe('/prefecture-map');
    expect([...national.searchParams.keys()]).toEqual(['area','find']);
    const selected=new URL(prefectureAtlasHref(p,params),'https://atlas.example');
    expect(selected.searchParams.get('pref')).toBe('47');
    expect(selected.searchParams.get('find')).toBe('沖繩 & 橋');
    const place=new URL(backToPlace(p,selected.searchParams),'https://atlas.example');
    expect(place.pathname).toBe('/places/47');
    expect(backToDirectory(p,place.searchParams)).toBe('/?area=kanto&find=%E6%B2%96%E7%B9%A9+%26+%E6%A9%8B#regions');
  });
  it('bounds long searches and drops invalid chapter and irrelevant parameters',()=>{
    const params=new URLSearchParams({area:'<script>',find:' '+ '縣'.repeat(100)+' ',pref:'bad',camera:'discard'});
    expect(directoryContext(params).get('find')).toHaveLength(64);
    expect(directoryContext(params).has('area')).toBe(false);
    expect([...directoryContext(params).keys()]).toEqual(['find']);
    expect(prefectureAtlasHref(undefined,new URLSearchParams('area=invalid&find=%20&pref=23'))).toBe('/prefecture-map');
    expect(backToDirectory(undefined,new URLSearchParams('area=invalid'))).toBe('/?area=north#regions');
  });
});
