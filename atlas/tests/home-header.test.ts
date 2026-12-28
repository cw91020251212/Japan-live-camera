// @vitest-environment jsdom
import {readFileSync} from 'node:fs';
import {beforeEach, describe, expect, it, vi} from 'vitest';

vi.mock('../src/home',()=>({
  mountHome:vi.fn(),
  mountHomeShell:vi.fn(()=>({resume:document.createElement('div'),consumeEarlySearch:()=>({submitted:false,typed:false})})),
}));
vi.mock('../src/home-hydrate',()=>({hydrateHome:vi.fn()}));
vi.mock('../src/map-page',()=>({mountMap:vi.fn()}));
vi.mock('../src/memory-controls',()=>({bindMemoryControls:vi.fn()}));
vi.mock('../src/reading-size',()=>({bindReadingSize:(trigger:HTMLButtonElement)=>{
  const dialog=document.createElement('dialog');
  dialog.id='reading-options';
  document.body.append(dialog);
  trigger.addEventListener('click',()=>{
    document.body.dataset.readingOpenedWithMenu=String(document.querySelector<HTMLElement>('.nav-row')?.hidden);
    dialog.showModal();
  });
  dialog.addEventListener('close',()=>trigger.focus());
}}));

let mobile:boolean;
let resize:()=>void;
async function mount(path='/',small=true){
  mobile=small;
  history.replaceState({},'',path);
  vi.stubGlobal('matchMedia',vi.fn(()=>({
    get matches(){return mobile;},
    media:'(max-width: 760px)',
    addEventListener:(_event:string,handler:()=>void)=>{resize=handler;},
    removeEventListener:vi.fn(),
  })));
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>({cameras:[],doors:[]})}));
  await import('../src/main');
}
const button=()=>document.querySelector<HTMLButtonElement>('.home-menu-trigger')!;
const panel=()=>document.querySelector<HTMLElement>('#home-navigation')!;

beforeEach(()=>{
  vi.resetModules();
  localStorage.clear();
  document.body.innerHTML='<div id="app"></div>';
  delete document.body.dataset.readingOpenedWithMenu;
  HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new Event('close'));};
});

describe('compact homepage header',()=>{
  it('reuses one hidden navigation with current-page and readable control labels',async()=>{
    await mount();
    expect(button().textContent).toBe('選單');
    expect(button().getAttribute('aria-controls')).toBe(panel().id);
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(panel().hidden).toBe(true);
    expect(panel().querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe('#regions');
    const phrasebookLink=panel().querySelector<HTMLAnchorElement>('a[href="/phrasebook/"]');
    expect(phrasebookLink?.textContent).toContain('旅日一句通');
    expect(document.querySelector('.home-main a[href="/phrasebook/"]')).toBeNull();
    expect(panel().querySelector('a[href="/map/all"]')).not.toBeNull();
    expect(panel().querySelector('.guide-trigger')).not.toBeNull();
    expect(panel().querySelector('.guide-trigger')).not.toBeNull();
    expect(panel().querySelector('.reading-trigger')).not.toBeNull();
    expect(document.querySelectorAll('.guide-trigger, .mobile-guide-trigger')).toHaveLength(1);
    expect(document.querySelector('.reading-trigger')?.getAttribute('aria-label')).toBe('字體大小');
    expect(document.querySelectorAll('.home-site-header > .header-inner > button')).toHaveLength(3);
    const ids=Array.from(document.querySelectorAll('[id]'),el=>el.id);
    expect(new Set(ids).size).toBe(ids.length);
    button().click();
    expect(panel().hidden).toBe(false);
    expect(button().getAttribute('aria-expanded')).toBe('true');
    button().click();
    expect(panel().hidden).toBe(true);
  });

  it('supports keyboard disclosure and Escape returns focus to the button',async()=>{
    await mount();
    button().click();
    panel().querySelector<HTMLAnchorElement>('a')!.focus();
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',cancelable:true}));
    expect(panel().hidden).toBe(true);
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button());
    expect(button().getAttribute('type')).toBe('button');
  });

  it('closes before the guide modal opens, then returns focus to a visible opener',async()=>{
    await mount();
    button().click();
    panel().querySelector<HTMLButtonElement>('.guide-trigger')!.click();
    expect(panel().hidden).toBe(true);
    const dialog=document.querySelector<HTMLDialogElement>('.guide')!;
    expect(dialog.open).toBe(true);
    dialog.close();
    expect(document.activeElement).toBe(button());
  });

  it('closes for reading-size and page links without duplicating entrances',async()=>{
    await mount();
    button().click();
    document.querySelector<HTMLButtonElement>('.reading-trigger')!.click();
    expect(document.body.dataset.readingOpenedWithMenu).toBe('true');
    button().click();
    panel().querySelector<HTMLAnchorElement>('a')!.click();
    expect(panel().hidden).toBe(true);
    expect(document.querySelectorAll('.guide-trigger')).toHaveLength(1);
  });

	  it('keeps the homepage navigation collapsed on desktop and across breakpoints',async()=>{
	    await mount('/',false);
	    expect(panel().hidden).toBe(true);
	    expect(panel().querySelector('a')!.getAttribute('href')).toBe('#regions');
	    button().click();
	    expect(panel().hidden).toBe(false);
	    button().click();
	    expect(panel().hidden).toBe(true);
	    mobile=true;resize();
	    expect(panel().hidden).toBe(true);
	    mobile=false;resize();
	    expect(panel().hidden).toBe(true);
	    expect(button().getAttribute('aria-expanded')).toBe('false');
	    mobile=true;resize();
    expect(panel().hidden).toBe(true);
	  });

  it.each(['/heritage/','/mascots/','/phrasebook/'])('keeps the non-map navigation collapsed on %s',async(path)=>{
    await mount(path,false);
    expect(document.querySelector('.home-menu-trigger')).not.toBeNull();
    expect(document.querySelector<HTMLElement>('#home-navigation')?.hidden).toBe(true);
  });

  it('scopes compact layout to mobile home and removes the entire closed panel (CSS contract)',()=>{
    const css=readFileSync('src/home-header.css','utf8');
    const sharedCss=readFileSync('src/share-site.css','utf8');
    expect(css).toContain('@media (max-width: 760px)');
    expect(css).toContain("grid-template-areas: 'brand menu'");
    expect(css).toContain('height: 56px');
    expect(css).toContain("grid-template-areas: 'brand size share menu'");
    expect(css).toContain('.site-header.home-site-header nav .reading-trigger');
	    expect(css).toContain('.site-header.home-site-header .nav-row[hidden] { display: none !important; }');
	    expect(css).toContain("grid-template-areas: 'brand menu'");
	    expect(css).toContain('.site-header.home-site-header > .header-inner > .share-trigger { display: none; }');
    expect(css).toContain('@media (max-width: 360px)');
    expect(css).toContain('.site-header.home-site-header .brand img { display: none; }');
    expect(css).toMatch(/\.site-header\.home-site-header \.brand b\s*\{[^}]*font-size: 1\.1rem;/);
    expect(css).not.toMatch(/\.map-main/);
    expect(sharedCss).toContain("grid-template-areas: 'brand menu';");
    expect(sharedCss).toContain('grid-template-rows: 56px;');
  });
});

const mapButton=()=>document.querySelector<HTMLButtonElement>('.map-menu-trigger')!;
const mapPanel=()=>document.querySelector<HTMLElement>('#map-navigation')!;

describe('compact map header',()=>{
  it('keeps just brand, current place and one menu outside the closed panel',async()=>{
    await mount('/map/kyushu');
    expect(document.querySelector('.home-menu-trigger,.home-site-header')).toBeNull();
    expect(document.querySelector('.brand')?.getAttribute('href')).toBe('/');
    expect(document.querySelector('.brand')?.getAttribute('aria-label')).toBe('日本在望首頁');
    expect(document.querySelector('.map-header-place')?.textContent).toBe('九州・沖繩');
    expect(mapButton().textContent).toBe('選單');
    expect(mapButton().getAttribute('aria-controls')).toBe(mapPanel().id);
    expect(mapButton().getAttribute('aria-expanded')).toBe('false');
    expect(mapPanel().hidden).toBe(true);
    expect(document.querySelectorAll('.site-header > .header-inner > button')).toHaveLength(2);
    expect(document.querySelectorAll('.site-header .share-trigger')).toHaveLength(1);
    expect(mapPanel().querySelector('a[href="/"]')?.textContent).toContain('地方探索');
    expect(mapPanel().querySelector('a[href="/map/all"]')).not.toBeNull();
    expect(mapPanel().querySelector('.reading-trigger')).not.toBeNull();
    expect(mapPanel().querySelector('.guide-trigger')).not.toBeNull();
    expect(document.querySelectorAll('.reading-trigger')).toHaveLength(1);
    expect(document.querySelectorAll('.guide-trigger')).toHaveLength(1);
    const ids=Array.from(document.querySelectorAll('[id]'),el=>el.id);
    expect(new Set(ids).size).toBe(ids.length);
    mapButton().click();
    expect(mapPanel().hidden).toBe(false);
    mapButton().click();
    expect(mapPanel().hidden).toBe(true);
  });

  it('labels the national route accurately without marking national as current on regional maps',async()=>{
    await mount('/map/all');
    expect(document.querySelector('.map-header-place')?.textContent).toBe('全國地圖');
    expect(mapPanel().querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe('/map/all');
  });

  it('supports Escape and returns focus from navigation to the visible menu',async()=>{
    await mount('/map/kanto');
    expect(mapPanel().querySelector('a[aria-current="page"]')).toBeNull();
    mapButton().click();
    mapPanel().querySelector<HTMLAnchorElement>('a')!.focus();
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',cancelable:true}));
    expect(mapPanel().hidden).toBe(true);
    expect(mapButton().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(mapButton());
  });

  it.each(['.guide-trigger','.reading-trigger'])('closes the panel for %s and restores a visible opener',async(selector)=>{
    await mount('/map/kyushu');
    mapButton().click();
    const trigger=mapPanel().querySelector<HTMLButtonElement>(selector)!;
    trigger.focus();trigger.click();
    expect(mapPanel().hidden).toBe(true);
    const dialog=document.querySelector<HTMLDialogElement>(selector==='.guide-trigger'?'.guide':'#reading-options')!;
    expect(dialog.open).toBe(true);
    if(selector==='.reading-trigger')expect(document.body.dataset.readingOpenedWithMenu).toBe('true');
    dialog.close();
    expect(document.activeElement).toBe(mapButton());
  });

  it.each(['.guide-trigger','.reading-trigger'])('handles resizing while %s dialog is open',async(selector)=>{
    await mount('/map/all',false);
    const trigger=mapPanel().querySelector<HTMLButtonElement>(selector)!;
    trigger.focus();trigger.click();
    const dialog=document.querySelector<HTMLDialogElement>(selector==='.guide-trigger'?'.guide':'#reading-options')!;
    mobile=true;resize();
    dialog.close();
    expect(document.activeElement).toBe(mapButton());
    mapButton().click();trigger.click();
    mobile=false;resize();
    dialog.close();
    expect(document.activeElement).toBe(trigger);
  });

  it('preserves desktop controls and closes for outside clicks or navigation links',async()=>{
    await mount('/map/all',false);
    expect(mapPanel().hidden).toBe(false);
    expect(mapPanel().querySelector('a')!.getAttribute('href')).toBe('/');
    mobile=true;resize();
    mapButton().click();
    document.getElementById('main')!.click();
    expect(mapPanel().hidden).toBe(true);
    mapButton().click();
    const explore=mapPanel().querySelector<HTMLAnchorElement>('a')!;
    explore.addEventListener('click',event=>event.preventDefault());
    explore.click();
    expect(mapPanel().hidden).toBe(true);
    mapButton().focus();
    mobile=false;resize();
    expect(mapPanel().hidden).toBe(false);
    expect(mapButton().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(explore);
  });

  it('uses a single 50px row at narrow tablet and mobile widths, with XL-safe grid overrides (CSS contract)',()=>{
    const css=readFileSync('src/map-header.css','utf8');
    expect(css).toContain('@media (max-width: 768px)');
    expect(css).toContain("grid-template-areas: 'brand place menu'");
    expect(css).toContain('height: 50px; min-height: 50px;');
    expect(css).toContain("grid-template-columns: auto minmax(0, 1fr) auto");
    expect(css).toContain(":root[data-reading-size='xl'] .site-header.map-site-header .header-inner");
    expect(css).toContain('.site-header.map-site-header .nav-row[hidden] { display: none !important; }');
    expect(css).toContain('@media (max-width: 360px)');
    expect(css).toContain('.site-header.map-site-header .brand img { display: none; }');
    expect(css).not.toMatch(/\.home-site-header|\.map-main|\.ma-/);
  });
});
