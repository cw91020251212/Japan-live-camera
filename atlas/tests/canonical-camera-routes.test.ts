// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {canonicalAtlasUrl,mapRouteHref,resolveAtlasRoute} from '../src/place-route';
import {prefectureByCode} from '../src/regions';

const mountMap=vi.hoisted(()=>vi.fn());
vi.mock('../src/map-page',()=>({mountMap}));
vi.mock('../src/memory-controls',()=>({bindMemoryControls:vi.fn()}));
vi.mock('../src/reading-size',()=>({bindReadingSize:vi.fn()}));
const hokkaido=prefectureByCode('01')!;
const resolve=(path:string)=>{const url=new URL(path,'https://atlas.example');return resolveAtlasRoute(url.pathname,url.searchParams);};

beforeEach(()=>{
  vi.resetModules();vi.clearAllMocks();localStorage.clear();
  document.body.innerHTML='<div id="app"></div>';
  history.replaceState({resume:'keep'},'','/');
  vi.stubGlobal('matchMedia',vi.fn(()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})));
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>({cameras:[],doors:[]})}));
});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});

describe('canonical single-prefecture camera routes',()=>{
  it('resolves both Hokkaido entry paths to exactly the same prefecture, while Kanto stays regional',()=>{
    expect(resolve('/map/hokkaido')).toEqual({kind:'map',region:'hokkaido',pref:hokkaido});
    expect(resolve('/map/hokkaido?pref=01')).toEqual(resolve('/map/hokkaido'));
    expect(resolve('/map/kanto')).toEqual({kind:'map',region:'kanto'});
    expect(mapRouteHref('hokkaido')).toBe('/map/hokkaido?pref=01');
    expect(mapRouteHref('kanto')).toBe('/map/kanto');
  });
  it('canonicalizes old deep links once without changing camera, search, directory context or hash',()=>{
    const original=new URL('https://atlas.example/map/hokkaido?camera=a%26b%2F%23&q=%E9%87%A7%E8%B7%AF&area=north&find=%E5%8C%97%E6%B5%B7%E9%81%93#camera');
    const canonical=canonicalAtlasUrl(original);
    expect(canonical.pathname).toBe(original.pathname);
    for(const key of ['camera','q','area','find'])expect(canonical.searchParams.get(key)).toBe(original.searchParams.get(key));
    expect(canonical.hash).toBe('#camera');expect(canonical.searchParams.get('pref')).toBe('01');
    expect(original.searchParams.has('pref')).toBe(false);
    expect(canonicalAtlasUrl(canonical).href).toBe(canonical.href);
    expect(canonicalAtlasUrl(new URL('https://atlas.example/map/kanto?camera=old#camera')).href).toBe('https://atlas.example/map/kanto?camera=old#camera');
  });
  it.each(['','1','00','13','48'])('keeps explicit invalid Hokkaido pref=%s missing rather than repairing it',code=>{
    const url=new URL(`/map/hokkaido?pref=${code}&camera=old`,'https://atlas.example');
    expect(resolveAtlasRoute(url.pathname,url.searchParams)).toEqual({kind:'missing'});
    expect(canonicalAtlasUrl(url).href).toBe(url.href);
  });
  it('boots an old Hokkaido deep link in the actual scoped map with a single replaceState and no extra back entry',async()=>{
    history.replaceState({resume:'keep'},'','/map/hokkaido?camera=old%26id&q=釧路&area=north&find=北海道#camera');
    const beforeLength=history.length,replace=vi.spyOn(history,'replaceState'),push=vi.spyOn(history,'pushState');
    await import('../src/main');
    await vi.waitFor(()=>expect(mountMap).toHaveBeenCalledTimes(1));
    expect(mountMap.mock.calls[0].slice(2)).toEqual(['hokkaido','old&id',hokkaido]);
    expect(replace).toHaveBeenCalledTimes(1);expect(push).not.toHaveBeenCalled();
    expect(history.length).toBe(beforeLength);expect(history.state).toEqual({resume:'keep'});
    const url=new URL(location.href);
    expect([...url.searchParams.entries()]).toEqual([['camera','old&id'],['q','釧路'],['area','north'],['find','北海道'],['pref','01']]);
    expect(url.hash).toBe('#camera');
    expect(document.title).toBe('北海道・LIVE CAM 鏡頭地圖｜街觀日本');
    vi.resetModules();await import('../src/main');
    await vi.waitFor(()=>expect(mountMap).toHaveBeenCalledTimes(2));
    expect(replace).toHaveBeenCalledTimes(1);expect(history.length).toBe(beforeLength);
  });
  it('boots already canonical Hokkaido without rewriting, and does not mount an invalid explicit scope',async()=>{
    history.replaceState(null,'','/map/hokkaido?pref=01');
    const replace=vi.spyOn(history,'replaceState');await import('../src/main');
    await vi.waitFor(()=>expect(mountMap).toHaveBeenCalledTimes(1));expect(replace).not.toHaveBeenCalled();
    vi.resetModules();mountMap.mockClear();history.replaceState(null,'','/map/hokkaido?pref=13');replace.mockClear();
    await import('../src/main');
    expect(document.querySelector('main h1')?.textContent).toBe('找不到這個地方');
    expect(mountMap).not.toHaveBeenCalled();expect(replace).not.toHaveBeenCalled();
  });
});
