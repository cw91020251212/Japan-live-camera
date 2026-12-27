import {describe,it,expect} from 'vitest';
import {clearTransientStartupParams} from '../src/startup-url';
import {resolveAtlasRoute} from '../src/place-route';

describe('startup URL query handling',()=>{
  it('preserves an explicit heritage component deep link while resetting filters',()=>{
    const url=clearTransientStartupParams(new URL('https://atlas.example/atlas/heritage/?site=1418&pref=22&place=2&county=22&kind=cultural&order=late'));
    expect(url.searchParams.get('site')).toBe('1418');
    expect(url.searchParams.get('pref')).toBe('22');
    expect(url.searchParams.get('place')).toBe('2');
    expect(url.searchParams.has('county')).toBe(false);
    expect(url.searchParams.has('kind')).toBe(false);
    expect(url.searchParams.has('order')).toBe(false);
  });
  it('preserves an explicit Onsen area deep link while resetting transient filters',()=>{
    const url=clearTransientStartupParams(new URL('https://atlas.example/atlas/onsen/?area=10%3A%E8%8D%89%E6%B4%A5%E6%B8%A9%E6%B3%89&pref=10&q=spa&tab=baths'));
    expect(url.searchParams.get('area')).toBe('10:草津温泉');
    expect(url.searchParams.has('pref')).toBe(false);
    expect(url.searchParams.has('q')).toBe(false);
    expect(url.searchParams.has('tab')).toBe(false);
    expect(resolveAtlasRoute('/onsen/',url.searchParams)).toEqual({kind:'onsen'});
  });

  it('continues clearing transient mountain map state on startup',()=>{
    const url=clearTransientStartupParams(new URL('https://atlas.example/atlas/mountains/?area=hokkaido&sort=name'));
    expect(url.search).toBe('');
  });
});
