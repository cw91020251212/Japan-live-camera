// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';

const mounts=vi.hoisted(()=>({atlas:vi.fn(),map:vi.fn(),home:vi.fn(),place:vi.fn()}));
vi.mock('../src/prefecture-atlas',()=>({mountPrefectureAtlas:mounts.atlas}));
vi.mock('../src/map-page',()=>({mountMap:mounts.map}));
vi.mock('../src/home',()=>({mountHome:mounts.home}));
vi.mock('../src/prefecture-page',()=>({mountPrefecture:mounts.place}));
vi.mock('../src/memory-controls',()=>({bindMemoryControls:vi.fn()}));
vi.mock('../src/reading-size',()=>({bindReadingSize:vi.fn()}));

beforeEach(()=>{
  vi.resetModules();vi.clearAllMocks();localStorage.clear();
  document.body.innerHTML='<div id="app"></div>';
  document.title='日本在望';
  history.replaceState(null,'','/');
  vi.stubGlobal('matchMedia',vi.fn(()=>({matches:true,addEventListener:vi.fn(),removeEventListener:vi.fn()})));
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>({cameras:[],doors:[]})}));
});
afterEach(()=>vi.unstubAllGlobals());
async function mount(path:string){history.replaceState(null,'',path);await import('../src/main');}

describe('prefecture atlas integration',()=>{
  it('lazily mounts the national atlas in a compact map-first shell with no catalog request or selected prefecture',async()=>{
    await mount('/prefecture-map?area=chubu&find=愛知&prefUnused=23&camera=private&token=discard');
    await vi.waitFor(()=>expect(mounts.atlas).toHaveBeenCalledTimes(1));
    const [root,params]=mounts.atlas.mock.calls[0] as [HTMLElement,URLSearchParams];
    expect(root).toBe(document.querySelector('main#main.map-main'));
    expect([...params.entries()]).toEqual([['area','chubu'],['find','愛知']]);
    expect(document.querySelector('.map-site-header')).not.toBeNull();
    expect(document.querySelector('.map-header-place')?.textContent).toBe('都道府縣地圖');
    expect(document.querySelector('.site-foot')).toBeNull();
    expect(document.title).toBe('都道府縣位置地圖｜日本在望');
    expect(document.querySelector('#map-navigation a')?.getAttribute('href')).toBe('/?area=chubu&find=%E6%84%9B%E7%9F%A5#regions');
    expect(fetch).not.toHaveBeenCalled();
    expect(mounts.map).not.toHaveBeenCalled();expect(mounts.home).not.toHaveBeenCalled();expect(mounts.place).not.toHaveBeenCalled();
  });
  it('passes a specifically requested prefecture and only allowlisted context to the synchronous atlas API',async()=>{
    await mount('/prefecture-map?pref=23&area=kanto&find= 愛知 &camera=discard&q=discard&token=discard');
    await vi.waitFor(()=>expect(mounts.atlas).toHaveBeenCalledTimes(1));
    const params=mounts.atlas.mock.calls[0][1] as URLSearchParams;
    expect([...params.entries()]).toEqual([['pref','23'],['area','kanto'],['find','愛知']]);
    expect(document.title).toBe('愛知縣・都道府縣位置地圖｜日本在望');
    expect(document.querySelector('.map-header-place')?.getAttribute('aria-label')).toBe('目前地圖：愛知縣');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('drops invalid chapters, bounds human-entered search and never forwards arbitrary params',async()=>{
    await mount('/prefecture-map?area=%3Cscript%3E&find='+encodeURIComponent('縣'.repeat(80))+'&scope=unsafe&camera=discard');
    await vi.waitFor(()=>expect(mounts.atlas).toHaveBeenCalledTimes(1));
    const params=mounts.atlas.mock.calls[0][1] as URLSearchParams;
    expect([...params.keys()]).toEqual(['find']);expect(params.get('find')).toHaveLength(64);
    expect(document.querySelector('script')).toBeNull();expect(fetch).not.toHaveBeenCalled();
  });
  it.each(['','00','48','23x','<script>'])('rejects the invalid requested prefecture %s without mounting or fetching',async code=>{
    await mount('/prefecture-map?pref='+encodeURIComponent(code));
    expect(document.querySelector('main h1')?.textContent).toBe('找不到這個地方');
    expect(mounts.atlas).not.toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();
  });
  it('leaves existing camera-map routing and catalog loading unchanged',async()=>{
    await mount('/map/chubu?pref=23&camera=example&area=kanto&find=愛知');
    await vi.waitFor(()=>expect(mounts.map).toHaveBeenCalledTimes(1));
    expect(fetch).toHaveBeenCalledWith('/catalog.json');
    expect(mounts.map.mock.calls[0].slice(2,4)).toEqual(['chubu','example']);
    expect(mounts.map.mock.calls[0][4].code).toBe('23');expect(mounts.atlas).not.toHaveBeenCalled();
    expect(document.title).toBe('愛知縣・LIVE CAM 鏡頭地圖｜日本在望');
  });
  it('registers the unique public route and keeps compact links wrapping in flow at narrow/XL widths',()=>{
    const routes=JSON.parse(readFileSync('tests/fixtures/manus-routes.json','utf8')).routes;
    expect(routes.filter((route:{path:string})=>route.path==='/prefecture-map')).toEqual([{path:'/prefecture-map',title:'都道府縣位置地圖'}]);
    const directoryCss=readFileSync('src/prefecture-directory.css','utf8');
    expect(directoryCss).toMatch(/\.directory-intro\s*\{[^}]*display: flex;[^}]*flex-wrap: wrap;/);
    expect(directoryCss).toMatch(/\.directory-atlas-link\s*\{[^}]*min-height: 44px;/);
    expect(directoryCss).not.toMatch(/\.directory-atlas-link\s*\{[^}]*(?:position:\s*(?:absolute|fixed)|display:\s*none)/);
    const detailCss=readFileSync('src/prefecture-page.css','utf8');
    expect(detailCss).toMatch(/\.pf-shortcuts\s*\{[^}]*flex-wrap: wrap;/);
    expect(detailCss).toContain('.pf-page .pf-shortcuts { grid-row:2; grid-column:1;');
    expect(detailCss).toContain('.pf-page .pf-photo { grid-column:1/-1; grid-row:3;');
  });
});
